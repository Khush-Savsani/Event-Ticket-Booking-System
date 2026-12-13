import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { BOOKINGS_MESSAGES } from '@/bookings/constants/bookings.messages.js';
import { CreateBookingDto } from '@/bookings/dto/create-booking.dto.js';
import { MyBookingsQueryDto } from '@/bookings/dto/my-bookings-query.dto.js';
import { Booking, BookingStatus } from '@/database/models/booking.model.js';
import { Event, EventCategory } from '@/database/models/event.model.js';

export interface BookingEventSummary {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: Date;
  end_date_time: Date;
  ticket_price: number;
  is_deleted: boolean;
}

export interface BookingResponse {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
  event?: BookingEventSummary;
}

export interface BookingActionResponse {
  message: string;
  booking: BookingResponse;
}

export interface PaginatedBookingsResponse {
  data: BookingResponse[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking)
    private readonly bookingModel: typeof Booking,
    @InjectModel(Event)
    private readonly eventModel: typeof Event,
    private readonly sequelize: Sequelize,
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    dto: CreateBookingDto,
  ): Promise<BookingActionResponse> {
    const { booking, event } = await this.sequelize.transaction(async (transaction) => {
      const lockedEvent = await this.eventModel.findOne({
        where: { id: eventId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!lockedEvent) {
        throw new NotFoundException(BOOKINGS_MESSAGES.EVENT_NOT_FOUND);
      }

      const now = new Date();
      if (lockedEvent.start_date_time.getTime() <= now.getTime()) {
        throw new BadRequestException(BOOKINGS_MESSAGES.EVENT_ALREADY_STARTED);
      }

      if (lockedEvent.seats_available < dto.tickets) {
        throw new BadRequestException(BOOKINGS_MESSAGES.INSUFFICIENT_SEATS);
      }

      const totalPrice = Number((Number(lockedEvent.ticket_price) * dto.tickets).toFixed(2));

      await lockedEvent.decrement('seats_available', { by: dto.tickets, transaction });

      const createdBooking = await this.bookingModel.create(
        {
          user_id: userId,
          event_id: lockedEvent.id,
          tickets: dto.tickets,
          total_price: totalPrice,
          status: BookingStatus.CONFIRMED,
          booked_at: now,
          cancelled_at: null,
        },
        { transaction },
      );

      return { booking: createdBooking, event: lockedEvent };
    });

    return {
      message: BOOKINGS_MESSAGES.BOOKING_CREATED,
      booking: this.toBookingResponse(booking, event),
    };
  }

  async getMyBookings(
    userId: string,
    query: MyBookingsQueryDto,
  ): Promise<PaginatedBookingsResponse> {
    const { page, limit } = query;
    const offset = (page - 1) * limit;

    const { rows, count } = await this.bookingModel.findAndCountAll({
      where: { user_id: userId },
      include: [
        {
          model: Event,
          as: 'event',
          paranoid: false,
          attributes: [
            'id',
            'event_code',
            'name',
            'venue',
            'category',
            'start_date_time',
            'end_date_time',
            'ticket_price',
            'deleted_at',
          ],
        },
      ],
      order: [['booked_at', 'DESC']],
      limit,
      offset,
    });

    return {
      data: rows.map((booking) => this.toBookingResponse(booking, booking.event)),
      meta: {
        total: count,
        page,
        limit,
        totalPages: count === 0 ? 0 : Math.ceil(count / limit),
      },
    };
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingActionResponse> {
    const { booking, event } = await this.sequelize.transaction(async (transaction) => {
      const lockedBooking = await this.bookingModel.findOne({
        where: { id: bookingId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!lockedBooking) {
        throw new NotFoundException(BOOKINGS_MESSAGES.BOOKING_NOT_FOUND);
      }

      if (lockedBooking.user_id !== userId) {
        throw new ForbiddenException(BOOKINGS_MESSAGES.BOOKING_FORBIDDEN);
      }

      if (lockedBooking.status === BookingStatus.CANCELLED) {
        throw new BadRequestException(BOOKINGS_MESSAGES.BOOKING_ALREADY_CANCELLED);
      }

      const lockedEvent = await this.eventModel.findOne({
        where: { id: lockedBooking.event_id },
        paranoid: false,
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!lockedEvent || lockedEvent.deleted_at !== null) {
        throw new BadRequestException(BOOKINGS_MESSAGES.CANNOT_CANCEL_DELETED_EVENT_BOOKING);
      }

      const now = new Date();
      if (lockedEvent.start_date_time.getTime() <= now.getTime()) {
        throw new BadRequestException(BOOKINGS_MESSAGES.CANNOT_CANCEL_STARTED_EVENT);
      }

      await lockedEvent.increment('seats_available', {
        by: lockedBooking.tickets,
        transaction,
      });

      await lockedBooking.update(
        {
          status: BookingStatus.CANCELLED,
          cancelled_at: now,
        },
        { transaction },
      );

      return { booking: lockedBooking, event: lockedEvent };
    });

    return {
      message: BOOKINGS_MESSAGES.BOOKING_CANCELLED,
      booking: this.toBookingResponse(booking, event),
    };
  }

  async cancelConfirmedBookingsForDeletedEvent(
    event: Event,
    transaction: Transaction,
  ): Promise<void> {
    const rawSum = await this.bookingModel.sum('tickets', {
      where: {
        event_id: event.id,
        status: BookingStatus.CONFIRMED,
      },
      transaction,
    });
    const totalConfirmedTickets = Number.isFinite(Number(rawSum)) ? Number(rawSum) : 0;

    if (totalConfirmedTickets <= 0) {
      return;
    }

    await this.bookingModel.update(
      {
        status: BookingStatus.CANCELLED,
        cancelled_at: new Date(),
      },
      {
        where: {
          event_id: event.id,
          status: BookingStatus.CONFIRMED,
        },
        transaction,
      },
    );

    await event.increment('seats_available', {
      by: totalConfirmedTickets,
      transaction,
    });
  }

  private toBookingResponse(booking: Booking, event?: Event): BookingResponse {
    return {
      id: booking.id,
      user_id: booking.user_id,
      event_id: booking.event_id,
      tickets: booking.tickets,
      total_price: Number(booking.total_price),
      status: booking.status,
      booked_at: booking.booked_at,
      cancelled_at: booking.cancelled_at,
      created_at: booking.created_at,
      updated_at: booking.updated_at,
      ...(event
        ? {
            event: {
              id: event.id,
              event_code: event.event_code,
              name: event.name,
              venue: event.venue,
              category: event.category,
              start_date_time: event.start_date_time,
              end_date_time: event.end_date_time,
              ticket_price: Number(event.ticket_price),
              is_deleted: event.deleted_at !== null,
            },
          }
        : {}),
    };
  }
}
