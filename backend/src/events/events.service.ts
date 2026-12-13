import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, UniqueConstraintError, type WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { BookingsService } from '@/bookings/bookings.service.js';
import { Event, EventCategory } from '@/database/models/event.model.js';
import { EVENTS_MESSAGES } from '@/events/constants/events.messages.js';
import { AddSeatsDto } from '@/events/dto/add-seats.dto.js';
import { CreateEventDto } from '@/events/dto/create-event.dto.js';
import { SearchEventsQueryDto } from '@/events/dto/search-events.dto.js';
import { UpdateEventDto } from '@/events/dto/update-event.dto.js';
import { MAX_PG_INT } from '@/events/schemas/create-event.schema.js';

export interface EventResponse {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: Date;
  end_date_time: Date;
  ticket_price: number;
  seats_available: number;
  created_at: Date;
  updated_at: Date;
}

export interface PaginatedEventsResponse {
  data: EventResponse[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface EventActionResponse {
  message: string;
  event: EventResponse;
}

export interface DeleteEventResponse {
  message: string;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectModel(Event)
    private readonly eventModel: typeof Event,
    private readonly sequelize: Sequelize,
    private readonly bookingsService: BookingsService,
  ) {}

  async create(dto: CreateEventDto): Promise<EventActionResponse> {
    const startDate = new Date(dto.start_date_time);
    const endDate = new Date(dto.end_date_time);

    this.validateEffectiveDates(startDate, endDate);

    const { prefix, lockKey } = this.buildEventCodePrefixAndLockKey(startDate);

    try {
      const createdEvent = await this.sequelize.transaction(async (transaction) => {
        await this.sequelize.query('SELECT pg_advisory_xact_lock(:lockKey);', {
          replacements: { lockKey },
          transaction,
        });

        const latestEventForDate = await this.eventModel.findOne({
          where: {
            event_code: { [Op.like]: `${prefix}%` },
          },
          order: [
            [Sequelize.literal('LENGTH("event_code")'), 'DESC'],
            ['event_code', 'DESC'],
          ],
          paranoid: false,
          transaction,
        });

        const nextSequence = this.extractNextSequence(latestEventForDate?.event_code, prefix);
        const eventCode = `${prefix}${String(nextSequence).padStart(3, '0')}`;

        return this.eventModel.create(
          {
            event_code: eventCode,
            name: dto.name,
            venue: dto.venue,
            category: dto.category,
            start_date_time: startDate,
            end_date_time: endDate,
            ticket_price: dto.ticket_price,
            seats_available: dto.seats_available,
          },
          { transaction },
        );
      });

      return {
        message: EVENTS_MESSAGES.EVENT_CREATED,
        event: this.toEventResponse(createdEvent),
      };
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictException(EVENTS_MESSAGES.EVENT_CODE_CONFLICT);
      }
      throw error;
    }
  }

  async findAllUpcoming(
    page: number,
    limit: number,
  ): Promise<PaginatedEventsResponse> {
    const offset = (page - 1) * limit;
    const { rows, count } = await this.eventModel.findAndCountAll({
      where: {
        start_date_time: { [Op.gt]: Sequelize.fn('NOW') },
      },
      order: [['start_date_time', 'ASC']],
      limit,
      offset,
    });

    return this.toPaginatedResponse(rows, count, page, limit);
  }

  async search(query: SearchEventsQueryDto): Promise<PaginatedEventsResponse> {
    const { page, limit } = query;
    const offset = (page - 1) * limit;

    const dateConditions: WhereOptions[] = [
      { start_date_time: { [Op.gt]: Sequelize.fn('NOW') } },
    ];

    if (query.startDate) {
      dateConditions.push({
        start_date_time: { [Op.gte]: this.parseQueryDate(query.startDate, false) },
      });
    }

    if (query.endDate) {
      dateConditions.push({
        start_date_time: { [Op.lte]: this.parseQueryDate(query.endDate, true) },
      });
    }

    const andConditions: WhereOptions[] = [...dateConditions];

    if (query.search) {
      const pattern = `%${query.search}%`;
      andConditions.push({
        [Op.or]: [
          { name: { [Op.iLike]: pattern } },
          { venue: { [Op.iLike]: pattern } },
          { event_code: { [Op.iLike]: pattern } },
        ],
      });
    }

    if (query.event_code) {
      andConditions.push({
        event_code: { [Op.iLike]: `%${query.event_code}%` },
      });
    }

    if (query.name) {
      andConditions.push({
        name: { [Op.iLike]: `%${query.name}%` },
      });
    }

    if (query.venue) {
      andConditions.push({
        venue: { [Op.iLike]: `%${query.venue}%` },
      });
    }

    if (query.category) {
      andConditions.push({
        category: query.category,
      });
    }

    if (query.minPrice !== undefined) {
      andConditions.push({
        ticket_price: { [Op.gte]: query.minPrice },
      });
    }

    if (query.maxPrice !== undefined) {
      andConditions.push({
        ticket_price: { [Op.lte]: query.maxPrice },
      });
    }

    const { rows, count } = await this.eventModel.findAndCountAll({
      where: { [Op.and]: andConditions },
      order: [['start_date_time', 'ASC']],
      limit,
      offset,
    });

    return this.toPaginatedResponse(rows, count, page, limit);
  }

  async update(id: string, dto: UpdateEventDto): Promise<EventActionResponse> {
    const updatedEvent = await this.sequelize.transaction(async (transaction) => {
      const event = await this.eventModel.findOne({
        where: { id },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!event) {
        throw new NotFoundException(EVENTS_MESSAGES.EVENT_NOT_FOUND);
      }

      const effectiveStart = dto.start_date_time
        ? new Date(dto.start_date_time)
        : event.start_date_time;
      const effectiveEnd = dto.end_date_time
        ? new Date(dto.end_date_time)
        : event.end_date_time;

      this.validateEffectiveDates(effectiveStart, effectiveEnd);

      await event.update(
        {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.venue !== undefined ? { venue: dto.venue } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.start_date_time !== undefined ? { start_date_time: effectiveStart } : {}),
          ...(dto.end_date_time !== undefined ? { end_date_time: effectiveEnd } : {}),
          ...(dto.ticket_price !== undefined ? { ticket_price: dto.ticket_price } : {}),
        },
        { transaction },
      );

      return event;
    });

    return {
      message: EVENTS_MESSAGES.EVENT_UPDATED,
      event: this.toEventResponse(updatedEvent),
    };
  }

  async remove(id: string): Promise<DeleteEventResponse> {
    await this.sequelize.transaction(async (transaction) => {
      const event = await this.eventModel.findOne({
        where: { id },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!event) {
        throw new NotFoundException(EVENTS_MESSAGES.EVENT_NOT_FOUND);
      }

      await this.bookingsService.cancelConfirmedBookingsForDeletedEvent(event, transaction);
      await event.destroy({ transaction });
    });

    return { message: EVENTS_MESSAGES.EVENT_DELETED };
  }

  async addSeats(id: string, dto: AddSeatsDto): Promise<EventActionResponse> {
    const updatedEvent = await this.sequelize.transaction(async (transaction) => {
      const event = await this.eventModel.findOne({
        where: { id },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!event) {
        throw new NotFoundException(EVENTS_MESSAGES.EVENT_NOT_FOUND);
      }

      if (event.seats_available + dto.seats > MAX_PG_INT) {
        throw new BadRequestException(EVENTS_MESSAGES.SEATS_INTEGER_OVERFLOW);
      }

      await event.increment('seats_available', { by: dto.seats, transaction });
      await event.reload({ transaction });

      return event;
    });

    return {
      message: EVENTS_MESSAGES.SEATS_ADDED,
      event: this.toEventResponse(updatedEvent),
    };
  }

  private validateEffectiveDates(startDate: Date, endDate: Date): void {
    if (startDate.getTime() <= Date.now()) {
      throw new BadRequestException(EVENTS_MESSAGES.EVENT_START_MUST_BE_FUTURE);
    }

    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestException(EVENTS_MESSAGES.INVALID_EVENT_DATES);
    }
  }

  private buildEventCodePrefixAndLockKey(startDate: Date): {
    prefix: string;
    lockKey: number;
  } {
    const year = startDate.getUTCFullYear();
    const month = String(startDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(startDate.getUTCDate()).padStart(2, '0');
    const dateKey = `${year}${month}${day}`;

    return {
      prefix: `EVT-${dateKey}-`,
      lockKey: Number(dateKey),
    };
  }

  private extractNextSequence(existingCode: string | undefined, prefix: string): number {
    if (!existingCode || !existingCode.startsWith(prefix)) {
      return 1;
    }

    const numericPart = Number(existingCode.slice(prefix.length));
    if (!Number.isInteger(numericPart) || numericPart < 1) {
      return 1;
    }

    return numericPart + 1;
  }

  private parseQueryDate(rawDate: string, isEndOfDay: boolean): Date {
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      return new Date(isEndOfDay ? `${rawDate}T23:59:59.999Z` : `${rawDate}T00:00:00.000Z`);
    }

    return new Date(rawDate);
  }

  private toPaginatedResponse(
    rows: Event[],
    total: number,
    page: number,
    limit: number,
  ): PaginatedEventsResponse {
    return {
      data: rows.map((event) => this.toEventResponse(event)),
      meta: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  private toEventResponse(event: Event): EventResponse {
    return {
      id: event.id,
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      start_date_time: event.start_date_time,
      end_date_time: event.end_date_time,
      ticket_price: Number(event.ticket_price),
      seats_available: event.seats_available,
      created_at: event.created_at,
      updated_at: event.updated_at,
    };
  }
}
