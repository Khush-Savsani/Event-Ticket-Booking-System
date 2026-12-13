import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { BookingsModule } from '@/bookings/bookings.module.js';
import { Event } from '@/database/models/event.model.js';
import { EventsController } from '@/events/events.controller.js';
import { EventsService } from '@/events/events.service.js';

@Module({
  imports: [SequelizeModule.forFeature([Event]), BookingsModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
