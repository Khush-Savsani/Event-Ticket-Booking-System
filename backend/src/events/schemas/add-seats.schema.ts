import { z } from 'zod';
import { MAX_PG_INT } from '@/events/schemas/create-event.schema.js';

export const addSeatsSchema = z.strictObject({
  seats: z
    .number({ error: 'Seats count is required' })
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1')
    .max(MAX_PG_INT, 'Seats exceeds maximum integer limit'),
});
