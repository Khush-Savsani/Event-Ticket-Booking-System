import { z } from 'zod';
import { MAX_PG_INT } from '@/events/schemas/create-event.schema.js';

export const createBookingSchema = z.strictObject({
  tickets: z
    .number({ error: 'Tickets count is required' })
    .int('Tickets must be a whole number')
    .min(1, 'Tickets must be at least 1')
    .max(MAX_PG_INT, 'Tickets exceeds maximum integer limit'),
});
