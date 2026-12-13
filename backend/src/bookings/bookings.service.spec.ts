import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { BookingsService } from '@/bookings/bookings.service.js';
import { createBookingSchema } from '@/bookings/dto/create-booking.dto.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';
import { Booking, BookingStatus } from '@/database/models/booking.model.js';
import { Event, EventCategory } from '@/database/models/event.model.js';

describe('BookingsService & Validation', () => {
  let bookingsService: BookingsService;

  const mockTransaction = {
    LOCK: { UPDATE: 'UPDATE' },
  };

  const mockBookingModel = {
    findOne: vi.fn(),
    create: vi.fn(),
    findAndCountAll: vi.fn(),
    update: vi.fn(),
    sum: vi.fn(),
  };

  const mockEventModel = {
    findOne: vi.fn(),
  };

  const mockSequelize = {
    transaction: vi.fn(
      async (callback: (transaction: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  };

  const futureStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const futureEnd = new Date(Date.now() + 28 * 60 * 60 * 1000);

  const buildMockEvent = (overrides: Record<string, unknown> = {}) => {
    const state = {
      id: 'event-uuid-1',
      event_code: 'EVT-20261225-001',
      name: 'Winter Rock Concert',
      venue: 'Main Arena',
      category: EventCategory.CONCERT,
      start_date_time: futureStart,
      end_date_time: futureEnd,
      ticket_price: '250.50',
      seats_available: 10,
      deleted_at: null,
      ...overrides,
    };

    return {
      ...state,
      decrement: vi.fn(async (_field: string, opts: { by: number }) => {
        state.seats_available -= opts.by;
      }),
      increment: vi.fn(async (_field: string, opts: { by: number }) => {
        state.seats_available += opts.by;
      }),
      get seats_available() {
        return state.seats_available;
      },
    };
  };

  const buildMockBooking = (overrides: Record<string, unknown> = {}) => {
    const state = {
      id: 'booking-uuid-1',
      user_id: 'user-uuid-1',
      event_id: 'event-uuid-1',
      tickets: 2,
      total_price: '501.00',
      status: BookingStatus.CONFIRMED,
      booked_at: new Date('2026-12-13T10:00:00.000Z'),
      cancelled_at: null as Date | null,
      created_at: new Date('2026-12-13T10:00:00.000Z'),
      updated_at: new Date('2026-12-13T10:00:00.000Z'),
      ...overrides,
    };

    return {
      ...state,
      get status() {
        return state.status;
      },
      get cancelled_at() {
        return state.cancelled_at;
      },
      update: vi.fn(async (patch: Record<string, unknown>) => {
        Object.assign(state, patch);
      }),
    };
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockEventModel.findOne.mockResolvedValue(null);
    mockBookingModel.findOne.mockResolvedValue(null);
    mockBookingModel.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });
    mockBookingModel.create.mockImplementation(async (data: Record<string, unknown>) =>
      buildMockBooking(data),
    );
    mockBookingModel.update.mockResolvedValue([0]);
    mockBookingModel.sum.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: getModelToken(Booking), useValue: mockBookingModel },
        { provide: getModelToken(Event), useValue: mockEventModel },
        { provide: Sequelize, useValue: mockSequelize },
      ],
    }).compile();

    bookingsService = module.get<BookingsService>(BookingsService);
  });

  describe('bookTickets', () => {
    it('should create a CONFIRMED booking, calculate total_price, and decrease available seats with row lock', async () => {
      const event = buildMockEvent({ seats_available: 10, ticket_price: '250.50' });
      mockEventModel.findOne.mockResolvedValue(event);

      const result = await bookingsService.bookTickets('user-uuid-1', 'event-uuid-1', {
        tickets: 3,
      });

      expect(mockEventModel.findOne).toHaveBeenCalledWith({
        where: { id: 'event-uuid-1' },
        lock: mockTransaction.LOCK.UPDATE,
        transaction: mockTransaction,
      });
      expect(event.decrement).toHaveBeenCalledWith('seats_available', {
        by: 3,
        transaction: mockTransaction,
      });
      expect(mockBookingModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-uuid-1',
          event_id: 'event-uuid-1',
          tickets: 3,
          total_price: 751.5,
          status: BookingStatus.CONFIRMED,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(result.booking.total_price).toBe(751.5);
      expect(result.booking.status).toBe(BookingStatus.CONFIRMED);
    });

    it('should reject nonexistent or soft-deleted events with NotFoundException', async () => {
      mockEventModel.findOne.mockResolvedValue(null);

      await expect(
        bookingsService.bookTickets('user-uuid-1', 'missing-event', { tickets: 2 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject booking for an event that has already started', async () => {
      const startedEvent = buildMockEvent({
        start_date_time: new Date(Date.now() - 60_000),
      });
      mockEventModel.findOne.mockResolvedValue(startedEvent);

      await expect(
        bookingsService.bookTickets('user-uuid-1', 'event-uuid-1', { tickets: 1 }),
      ).rejects.toThrow(BadRequestException);
      expect(startedEvent.decrement).not.toHaveBeenCalled();
    });

    it('should reject booking when requested tickets exceed seats_available without changing seats', async () => {
      const event = buildMockEvent({ seats_available: 2 });
      mockEventModel.findOne.mockResolvedValue(event);

      await expect(
        bookingsService.bookTickets('user-uuid-1', 'event-uuid-1', { tickets: 5 }),
      ).rejects.toThrow(BadRequestException);
      expect(event.decrement).not.toHaveBeenCalled();
      expect(mockBookingModel.create).not.toHaveBeenCalled();
    });

    it('should reject invalid ticket counts and unexpected fields in CreateBookingDto', () => {
      const pipe = new ZodValidationPipe(createBookingSchema);

      expect(() => pipe.transform({ tickets: 0 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ tickets: -2 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ tickets: 1.5 })).toThrow(BadRequestException);
      expect(() => pipe.transform({ tickets: '2' })).toThrow(BadRequestException);
      expect(() => pipe.transform({ tickets: 2, user_id: 'hack' })).toThrow(BadRequestException);
    });

    it('should propagate error so transaction rolls back when booking creation fails', async () => {
      const event = buildMockEvent({ seats_available: 10 });
      mockEventModel.findOne.mockResolvedValue(event);
      mockBookingModel.create.mockRejectedValue(new Error('DB insert failed'));

      await expect(
        bookingsService.bookTickets('user-uuid-1', 'event-uuid-1', { tickets: 2 }),
      ).rejects.toThrow('DB insert failed');
    });

    it('should prevent overselling under concurrent booking attempts for remaining seats', async () => {
      const sharedEvent = buildMockEvent({ seats_available: 3 });
      mockEventModel.findOne.mockResolvedValue(sharedEvent);

      const firstBooking = await bookingsService.bookTickets('user-1', 'event-uuid-1', {
        tickets: 2,
      });
      expect(firstBooking.booking.tickets).toBe(2);
      expect(sharedEvent.seats_available).toBe(1);

      await expect(
        bookingsService.bookTickets('user-2', 'event-uuid-1', { tickets: 2 }),
      ).rejects.toThrow(BadRequestException);
      expect(sharedEvent.seats_available).toBe(1);
    });
  });

  describe('getMyBookings', () => {
    it('should fetch only the authenticated user bookings with event details including soft-deleted events', async () => {
      const deletedEvent = buildMockEvent({ deleted_at: new Date('2026-12-12T10:00:00.000Z') });
      const booking = buildMockBooking({
        status: BookingStatus.CANCELLED,
        cancelled_at: new Date('2026-12-12T10:00:00.000Z'),
        event: deletedEvent,
      });
      mockBookingModel.findAndCountAll.mockResolvedValue({ rows: [booking], count: 15 });

      const result = await bookingsService.getMyBookings('user-uuid-1', {
        page: 2,
        limit: 5,
      });

      expect(mockBookingModel.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'user-uuid-1' },
          include: [
            expect.objectContaining({
              model: Event,
              as: 'event',
              paranoid: false,
            }),
          ],
          order: [['booked_at', 'DESC']],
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
      expect(result.data[0]?.event?.is_deleted).toBe(true);
    });

    it('should return a valid empty response when user has no bookings', async () => {
      mockBookingModel.findAndCountAll.mockResolvedValue({ rows: [], count: 0 });

      const result = await bookingsService.getMyBookings('user-uuid-1', {
        page: 1,
        limit: 12,
      });

      expect(result).toEqual({
        data: [],
        meta: {
          total: 0,
          page: 1,
          limit: 12,
          totalPages: 0,
        },
      });
    });
  });

  describe('cancelBooking', () => {
    it('should cancel a CONFIRMED booking, set cancelled_at, and restore seats', async () => {
      const booking = buildMockBooking({ user_id: 'user-uuid-1', tickets: 3 });
      const event = buildMockEvent({ seats_available: 7 });
      mockBookingModel.findOne.mockResolvedValue(booking);
      mockEventModel.findOne.mockResolvedValue(event);

      const result = await bookingsService.cancelBooking('user-uuid-1', 'booking-uuid-1');

      expect(event.increment).toHaveBeenCalledWith('seats_available', {
        by: 3,
        transaction: mockTransaction,
      });
      expect(booking.update).toHaveBeenCalledWith(
        {
          status: BookingStatus.CANCELLED,
          cancelled_at: expect.any(Date),
        },
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(result.booking.status).toBe(BookingStatus.CANCELLED);
      expect(event.seats_available).toBe(10);
    });

    it('should throw NotFoundException when booking does not exist', async () => {
      mockBookingModel.findOne.mockResolvedValue(null);

      await expect(
        bookingsService.cancelBooking('user-uuid-1', 'missing-booking'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when another user tries to cancel the booking', async () => {
      const booking = buildMockBooking({ user_id: 'owner-user-id' });
      mockBookingModel.findOne.mockResolvedValue(booking);

      await expect(
        bookingsService.cancelBooking('other-user-id', 'booking-uuid-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject cancelling an already-cancelled booking and prevent double seat restoration', async () => {
      const booking = buildMockBooking({
        user_id: 'user-uuid-1',
        status: BookingStatus.CONFIRMED,
        tickets: 2,
      });
      const event = buildMockEvent({ seats_available: 8 });
      mockBookingModel.findOne.mockResolvedValue(booking);
      mockEventModel.findOne.mockResolvedValue(event);

      await bookingsService.cancelBooking('user-uuid-1', 'booking-uuid-1');
      expect(event.seats_available).toBe(10);

      await expect(
        bookingsService.cancelBooking('user-uuid-1', 'booking-uuid-1'),
      ).rejects.toThrow(BadRequestException);
      expect(event.seats_available).toBe(10);
    });

    it('should reject cancelling a booking after the event has started', async () => {
      const booking = buildMockBooking({ user_id: 'user-uuid-1' });
      const startedEvent = buildMockEvent({
        start_date_time: new Date(Date.now() - 60_000),
      });
      mockBookingModel.findOne.mockResolvedValue(booking);
      mockEventModel.findOne.mockResolvedValue(startedEvent);

      await expect(
        bookingsService.cancelBooking('user-uuid-1', 'booking-uuid-1'),
      ).rejects.toThrow(BadRequestException);
      expect(startedEvent.increment).not.toHaveBeenCalled();
    });

    it('should propagate error so transaction rolls back when cancellation update fails', async () => {
      const booking = buildMockBooking({ user_id: 'user-uuid-1' });
      const event = buildMockEvent({ seats_available: 5 });
      booking.update.mockRejectedValue(new Error('DB update failed'));
      mockBookingModel.findOne.mockResolvedValue(booking);
      mockEventModel.findOne.mockResolvedValue(event);

      await expect(
        bookingsService.cancelBooking('user-uuid-1', 'booking-uuid-1'),
      ).rejects.toThrow('DB update failed');
    });
  });

  describe('cancelConfirmedBookingsForDeletedEvent', () => {
    it('should cancel only CONFIRMED bookings and restore their seats atomically', async () => {
      const event = buildMockEvent({ seats_available: 5 });
      mockBookingModel.sum.mockResolvedValue(4);

      await bookingsService.cancelConfirmedBookingsForDeletedEvent(
        event as unknown as Event,
        mockTransaction as unknown as Transaction,
      );

      expect(mockBookingModel.update).toHaveBeenCalledWith(
        {
          status: BookingStatus.CANCELLED,
          cancelled_at: expect.any(Date),
        },
        {
          where: {
            event_id: 'event-uuid-1',
            status: BookingStatus.CONFIRMED,
          },
          transaction: mockTransaction,
        },
      );
      expect(event.increment).toHaveBeenCalledWith('seats_available', {
        by: 4,
        transaction: mockTransaction,
      });
    });

    it('should do nothing when there are no CONFIRMED bookings for the deleted event', async () => {
      const event = buildMockEvent({ seats_available: 10 });
      mockBookingModel.sum.mockResolvedValue(null);

      await bookingsService.cancelConfirmedBookingsForDeletedEvent(
        event as unknown as Event,
        mockTransaction as unknown as Transaction,
      );

      expect(mockBookingModel.update).not.toHaveBeenCalled();
      expect(event.increment).not.toHaveBeenCalled();
    });
  });
});
