import { z } from 'zod';
import { EventCategory } from '@/database/models/event.model.js';

const queryDateSchema = z.union([
  z.iso.datetime({ offset: true }),
  z.iso.date(),
], {
  error: 'Invalid date format. Use ISO datetime or YYYY-MM-DD.',
});

export const searchEventsQuerySchema = z
  .strictObject({
    search: z.string().trim().min(1).max(200).optional(),
    event_code: z.string().trim().toUpperCase().min(1).max(30).optional(),
    name: z.string().trim().min(1).max(150).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.enum(EventCategory, { error: 'Invalid event category' }).optional(),
    startDate: queryDateSchema.optional(),
    endDate: queryDateSchema.optional(),
    minPrice: z.coerce
      .number({ error: 'minPrice must be a valid number' })
      .finite('minPrice must be a valid number')
      .min(0, 'minPrice must be at least 0')
      .optional(),
    maxPrice: z.coerce
      .number({ error: 'maxPrice must be a valid number' })
      .finite('maxPrice must be a valid number')
      .min(0, 'maxPrice must be at least 0')
      .optional(),
    page: z.coerce
      .number({ error: 'page must be a valid number' })
      .int('page must be a whole number')
      .min(1, 'page must be at least 1')
      .default(1),
    limit: z.coerce
      .number({ error: 'limit must be a valid number' })
      .int('limit must be a whole number')
      .min(1, 'limit must be at least 1')
      .max(50, 'limit must not exceed 50')
      .default(12),
  })
  .refine(
    (data) =>
      data.startDate === undefined ||
      data.endDate === undefined ||
      new Date(data.endDate).getTime() >= new Date(data.startDate).getTime(),
    {
      message: 'endDate must not be earlier than startDate',
      path: ['endDate'],
    },
  )
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.maxPrice >= data.minPrice,
    {
      message: 'maxPrice must not be lower than minPrice',
      path: ['maxPrice'],
    },
  );
