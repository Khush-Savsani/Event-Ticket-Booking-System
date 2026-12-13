import { z } from 'zod';

export const myBookingsQuerySchema = z.strictObject({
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
});
