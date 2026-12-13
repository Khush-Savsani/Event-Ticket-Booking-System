import { z } from 'zod';
import {
  eventCategorySchema,
  eventDateTimeSchema,
  eventNameSchema,
  eventTicketPriceSchema,
  eventVenueSchema,
} from '@/events/schemas/create-event.schema.js';

export const updateEventSchema = z
  .strictObject({
    name: eventNameSchema.optional(),
    venue: eventVenueSchema.optional(),
    category: eventCategorySchema.optional(),
    start_date_time: eventDateTimeSchema.optional(),
    end_date_time: eventDateTimeSchema.optional(),
    ticket_price: eventTicketPriceSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  })
  .refine(
    (data) =>
      data.start_date_time === undefined ||
      new Date(data.start_date_time).getTime() > Date.now(),
    {
      message: 'Start date and time must be in the future',
      path: ['start_date_time'],
    },
  )
  .refine(
    (data) =>
      data.start_date_time === undefined ||
      data.end_date_time === undefined ||
      new Date(data.end_date_time).getTime() > new Date(data.start_date_time).getTime(),
    {
      message: 'End date and time must be later than start date and time',
      path: ['end_date_time'],
    },
  );
