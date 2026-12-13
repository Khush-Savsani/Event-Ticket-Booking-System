import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { BookingsController } from '@/bookings/bookings.controller.js';
import { BookingsService } from '@/bookings/bookings.service.js';
import { Booking } from '@/database/models/booking.model.js';
import { Event } from '@/database/models/event.model.js';

@Module({
  imports: [SequelizeModule.forFeature([Booking, Event])],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
