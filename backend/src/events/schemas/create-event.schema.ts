import { z } from 'zod';
import { EventCategory } from '@/database/models/event.model.js';

export const MAX_PG_INT = 2_147_483_647;

export const eventNameSchema = z
  .string({ error: 'Event name is required' })
  .trim()
  .min(1, 'Event name must not be empty')
  .max(150, 'Event name must not exceed 150 characters');

export const eventVenueSchema = z
  .string({ error: 'Event venue is required' })
  .trim()
  .min(1, 'Event venue must not be empty')
  .max(200, 'Event venue must not exceed 200 characters');

export const eventCategorySchema = z.enum(EventCategory, {
  error: 'Invalid event category',
});

export const eventDateTimeSchema = z.iso.datetime({
  offset: true,
  error: 'Invalid ISO datetime format',
});

export const eventTicketPriceSchema = z
  .number({ error: 'Ticket price is required' })
  .finite('Ticket price must be a valid number')
  .min(0, 'Ticket price must be at least 0')
  .max(99_999_999.99, 'Ticket price exceeds maximum allowed value');

export const createEventSchema = z
  .strictObject({
    name: eventNameSchema,
    venue: eventVenueSchema,
    category: eventCategorySchema,
    start_date_time: eventDateTimeSchema,
    end_date_time: eventDateTimeSchema,
    ticket_price: eventTicketPriceSchema,
    seats_available: z
      .number({ error: 'Seats available is required' })
      .int('Seats available must be a whole number')
      .min(1, 'Seats available must be at least 1')
      .max(MAX_PG_INT, 'Seats available exceeds maximum integer limit'),
  })
  .refine((data) => new Date(data.start_date_time).getTime() > Date.now(), {
    message: 'Start date and time must be in the future',
    path: ['start_date_time'],
  })
  .refine(
    (data) => new Date(data.end_date_time).getTime() > new Date(data.start_date_time).getTime(),
    {
      message: 'End date and time must be later than start date and time',
      path: ['end_date_time'],
    },
  );
