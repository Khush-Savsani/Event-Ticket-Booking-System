import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard.js';
import {
  type BookingActionResponse,
  BookingsService,
  type PaginatedBookingsResponse,
} from '@/bookings/bookings.service.js';
import { type CancelBookingDto, cancelBookingSchema } from '@/bookings/dto/cancel-booking.dto.js';
import { type CreateBookingDto, createBookingSchema } from '@/bookings/dto/create-booking.dto.js';
import {
  type MyBookingsQueryDto,
  myBookingsQuerySchema,
} from '@/bookings/dto/my-bookings-query.dto.js';
import { CurrentUser } from '@/common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '@/common/interfaces/authenticated-user.interface.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';

@Controller('api')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('events/:id/book')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  bookTickets(
    @Param('id', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createBookingSchema)) dto: CreateBookingDto,
  ): Promise<BookingActionResponse> {
    return this.bookingsService.bookTickets(user.id, eventId, dto);
  }

  @Get('bookings/me')
  @HttpCode(HttpStatus.OK)
  getMyBookings(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(myBookingsQuerySchema)) query: MyBookingsQueryDto,
  ): Promise<PaginatedBookingsResponse> {
    return this.bookingsService.getMyBookings(user.id, query);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(HttpStatus.OK)
  cancelBooking(
    @Param('id', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(cancelBookingSchema)) _dto: CancelBookingDto,
  ): Promise<BookingActionResponse> {
    return this.bookingsService.cancelBooking(user.id, bookingId);
  }
}
