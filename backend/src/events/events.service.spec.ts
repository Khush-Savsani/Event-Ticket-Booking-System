import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { Op, UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { BookingsService } from '@/bookings/bookings.service.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';
import { Event, EventCategory } from '@/database/models/event.model.js';
import { addSeatsSchema } from '@/events/dto/add-seats.dto.js';
import { createEventSchema } from '@/events/dto/create-event.dto.js';
import { searchEventsQuerySchema } from '@/events/dto/search-events.dto.js';
import { updateEventSchema } from '@/events/dto/update-event.dto.js';
import { EventsService } from '@/events/events.service.js';
import { MAX_PG_INT } from '@/events/schemas/create-event.schema.js';

describe('EventsService & Validation', () => {
  let eventsService: EventsService;

  const mockTransaction = {
    LOCK: { UPDATE: 'UPDATE' },
  };

  const mockEventModel = {
    findOne: vi.fn(),
    create: vi.fn(),
    findAndCountAll: vi.fn(),
  };

  const mockSequelize = {
    query: vi.fn(),
    transaction: vi.fn(
      async (callback: (transaction: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  };

  const mockBookingsService = {
    cancelConfirmedBookingsForDeletedEvent: vi.fn(),
  };

  const futureStart = '2026-12-25T18:00:00.000Z';
  const futureEnd = '2026-12-25T22:00:00.000Z';

  const buildMockEvent = (overrides: Record<string, unknown> = {}) => {
    const state = {
      id: 'event-uuid-1',
      event_code: 'EVT-20261225-001',
      name: 'Winter Rock Concert',
      venue: 'Main Arena',
      category: EventCategory.CONCERT,
      start_date_time: new Date(futureStart),
      end_date_time: new Date(futureEnd),
      ticket_price: '499.50',
      seats_available: 100,
      created_at: new Date('2026-12-13T09:00:00.000Z'),
      updated_at: new Date('2026-12-13T09:00:00.000Z'),
      deleted_at: null,
      ...overrides,
    };

    return {
      ...state,
      update: vi.fn(async (patch: Record<string, unknown>) => {
        Object.assign(state, patch);
      }),
      destroy: vi.fn(async () => {
        state.deleted_at = new Date();
      }),
      increment: vi.fn(async (_field: string, opts: { by: number }) => {
        state.seats_available += opts.by;
      }),
      reload: vi.fn(async function (this: Record<string, unknown>) {
        Object.assign(this, state);
      }),
    };
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockSequelize.query.mockResolvedValue([[], 0]);
    mockBookingsService.cancelConfirmedBookingsForDeletedEvent.mockResolvedValue(undefined);
    mockEventModel.findOne.mockResolvedValue(null);
    mockEventModel.create.mockImplementation(async (data: Record<string, unknown>) =>
      buildMockEvent(data),
    );
    mockEventModel.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        { provide: getModelToken(Event), useValue: mockEventModel },
        { provide: Sequelize, useValue: mockSequelize },
        { provide: BookingsService, useValue: mockBookingsService },
      ],
    }).compile();

    eventsService = module.get<EventsService>(EventsService);
  });

  describe('create & event_code generation', () => {
    it('should create an event with auto-generated EVT-YYYYMMDD-001 code and acquire advisory lock', async () => {
      const result = await eventsService.create({
        name: 'Winter Rock Concert',
        venue: 'Main Arena',
        category: EventCategory.CONCERT,
        start_date_time: futureStart,
        end_date_time: futureEnd,
        ticket_price: 499.5,
        seats_available: 100,
      });

      expect(mockSequelize.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(:lockKey);',
        expect.objectContaining({
          replacements: { lockKey: 20261225 },
          transaction: mockTransaction,
        }),
      );
      expect(mockEventModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          paranoid: false,
          transaction: mockTransaction,
        }),
      );
      expect(result.event.event_code).toBe('EVT-20261225-001');
      expect(result.event.ticket_price).toBe(499.5);
      expect(result.event.seats_available).toBe(100);
    });

    it('should increment sequence on the same UTC date including soft-deleted events', async () => {
      mockEventModel.findOne.mockResolvedValue({
        event_code: 'EVT-20261225-002',
      });

      const result = await eventsService.create({
        name: 'Third Event Same Day',
        venue: 'Hall B',
        category: EventCategory.CONFERENCE,
        start_date_time: futureStart,
        end_date_time: futureEnd,
        ticket_price: 200,
        seats_available: 50,
      });

      expect(result.event.event_code).toBe('EVT-20261225-003');
    });

    it('should reset sequence to 001 for a new UTC calendar date', async () => {
      mockEventModel.findOne.mockResolvedValue(null);

      const result = await eventsService.create({
        name: 'Next Day Event',
        venue: 'Hall C',
        category: EventCategory.SPORTS,
        start_date_time: '2026-12-26T10:00:00.000Z',
        end_date_time: '2026-12-26T14:00:00.000Z',
        ticket_price: 150,
        seats_available: 80,
      });

      expect(mockSequelize.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(:lockKey);',
        expect.objectContaining({
          replacements: { lockKey: 20261226 },
        }),
      );
      expect(result.event.event_code).toBe('EVT-20261226-001');
    });

    it('should handle concurrent code generation and throw ConflictException on UniqueConstraintError', async () => {
      mockEventModel.create.mockRejectedValue(new UniqueConstraintError({}));

      await expect(
        eventsService.create({
          name: 'Concurrent Event',
          venue: 'Arena',
          category: EventCategory.THEATRE,
          start_date_time: futureStart,
          end_date_time: futureEnd,
          ticket_price: 100,
          seats_available: 20,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject invalid dates, prices, seat counts, and client-supplied event_code in CreateEventDto', () => {
      const pipe = new ZodValidationPipe(createEventSchema);

      expect(() =>
        pipe.transform({
          name: 'Past Event',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          start_date_time: '2020-01-01T10:00:00.000Z',
          end_date_time: '2020-01-01T12:00:00.000Z',
          ticket_price: 100,
          seats_available: 10,
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({
          name: 'Bad Range',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          start_date_time: futureEnd,
          end_date_time: futureStart,
          ticket_price: 100,
          seats_available: 10,
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({
          name: 'Negative Price',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          start_date_time: futureStart,
          end_date_time: futureEnd,
          ticket_price: -5,
          seats_available: 10,
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({
          name: 'Zero Seats',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          start_date_time: futureStart,
          end_date_time: futureEnd,
          ticket_price: 10,
          seats_available: 0,
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({
          event_code: 'EVT-CUSTOM-001',
          name: 'Custom Code Rejected',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          start_date_time: futureStart,
          end_date_time: futureEnd,
          ticket_price: 10,
          seats_available: 10,
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update allowed fields while keeping event_code immutable even when dates change', async () => {
      const existing = buildMockEvent();
      mockEventModel.findOne.mockResolvedValue(existing);

      const newStart = '2026-12-28T18:00:00.000Z';
      const newEnd = '2026-12-28T21:00:00.000Z';

      const result = await eventsService.update('event-uuid-1', {
        name: 'Updated Concert Name',
        start_date_time: newStart,
        end_date_time: newEnd,
      });

      expect(existing.update).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Updated Concert Name',
          start_date_time: new Date(newStart),
          end_date_time: new Date(newEnd),
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(result.event.event_code).toBe('EVT-20261225-001');
    });

    it('should reject update when effective end_date_time is not after start_date_time', async () => {
      const existing = buildMockEvent();
      mockEventModel.findOne.mockResolvedValue(existing);

      await expect(
        eventsService.update('event-uuid-1', {
          end_date_time: '2026-12-25T17:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when updating a nonexistent or soft-deleted event', async () => {
      mockEventModel.findOne.mockResolvedValue(null);

      await expect(
        eventsService.update('missing-id', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject seats_available and event_code in UpdateEventDto', () => {
      const pipe = new ZodValidationPipe(updateEventSchema);

      expect(() => pipe.transform({ seats_available: 500 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ event_code: 'EVT-20261225-999' })).toThrow(BadRequestException);
      expect(() => pipe.transform({})).toThrow(BadRequestException);
    });
  });

  describe('addSeats', () => {
    it('should atomically increment seats_available rather than overwriting', async () => {
      const existing = buildMockEvent({ seats_available: 100 });
      mockEventModel.findOne.mockResolvedValue(existing);

      const result = await eventsService.addSeats('event-uuid-1', { seats: 50 });

      expect(existing.increment).toHaveBeenCalledWith('seats_available', {
        by: 50,
        transaction: mockTransaction,
      });
      expect(result.event.seats_available).toBe(150);
    });

    it('should reject seat increments that exceed PostgreSQL integer max', async () => {
      const existing = buildMockEvent({ seats_available: MAX_PG_INT - 5 });
      mockEventModel.findOne.mockResolvedValue(existing);

      await expect(eventsService.addSeats('event-uuid-1', { seats: 10 })).rejects.toThrow(
        BadRequestException,
      );
      expect(existing.increment).not.toHaveBeenCalled();
    });

    it('should reject invalid seat counts in AddSeatsDto', () => {
      const pipe = new ZodValidationPipe(addSeatsSchema);

      expect(() => pipe.transform({ seats: 0 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ seats: -5 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ seats: 10.5 })).toThrow(BadRequestException);
    });
  });

  describe('remove (soft delete)', () => {
    it('should soft delete an existing event and cancel its confirmed bookings atomically', async () => {
      const existing = buildMockEvent();
      mockEventModel.findOne.mockResolvedValue(existing);

      const result = await eventsService.remove('event-uuid-1');

      expect(mockBookingsService.cancelConfirmedBookingsForDeletedEvent).toHaveBeenCalledWith(
        existing,
        mockTransaction,
      );
      expect(existing.destroy).toHaveBeenCalledWith({ transaction: mockTransaction });
      expect(result.message).toBe('Event deleted successfully.');
    });

    it('should throw NotFoundException when deleting an already soft-deleted or nonexistent event', async () => {
      mockEventModel.findOne.mockResolvedValue(null);

      await expect(eventsService.remove('event-uuid-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllUpcoming & search', () => {
    it('should list upcoming events sorted by start_date_time ASC with pagination', async () => {
      const event = buildMockEvent();
      mockEventModel.findAndCountAll.mockResolvedValue({ rows: [event], count: 15 });

      const result = await eventsService.findAllUpcoming(2, 5);

      expect(mockEventModel.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            start_date_time: { [Op.gt]: expect.anything() },
          },
          order: [['start_date_time', 'ASC']],
          limit: 5,
          offset: 5,
        }),
      );
      expect(result.meta).toEqual({
        total: 15,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
      expect(result.data).toHaveLength(1);
    });

    it('should apply search filters and exclude past events via start_date_time > NOW()', async () => {
      const event = buildMockEvent();
      mockEventModel.findAndCountAll.mockResolvedValue({ rows: [event], count: 1 });

      const pipe = new ZodValidationPipe(searchEventsQuerySchema);
      const query = pipe.transform({
        event_code: 'evt-20261225',
        name: 'Rock',
        venue: 'Arena',
        category: EventCategory.CONCERT,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        minPrice: '100',
        maxPrice: '600',
        page: '1',
        limit: '10',
      });

      const result = await eventsService.search(query);

      expect(mockEventModel.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            [Op.and]: expect.arrayContaining([
              { start_date_time: { [Op.gt]: expect.anything() } },
              { event_code: { [Op.iLike]: '%EVT-20261225%' } },
              { name: { [Op.iLike]: '%Rock%' } },
              { venue: { [Op.iLike]: '%Arena%' } },
              { category: EventCategory.CONCERT },
              { ticket_price: { [Op.gte]: 100 } },
              { ticket_price: { [Op.lte]: 600 } },
            ]),
          }),
          order: [['start_date_time', 'ASC']],
          limit: 10,
          offset: 0,
        }),
      );
      expect(result.data).toHaveLength(1);
    });

    it('should reject invalid search query ranges', () => {
      const pipe = new ZodValidationPipe(searchEventsQuerySchema);

      expect(() =>
        pipe.transform({ minPrice: '500', maxPrice: '100' }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({ startDate: '2026-12-30', endDate: '2026-12-01' }),
      ).toThrow(BadRequestException);

      expect(() => pipe.transform({ limit: '100' })).toThrow(BadRequestException);
    });
  });
});
