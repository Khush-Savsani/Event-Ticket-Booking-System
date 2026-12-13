import { z } from 'zod';
import { addSeatsSchema } from '@/events/schemas/add-seats.schema.js';

export type AddSeatsDto = z.infer<typeof addSeatsSchema>;
export { addSeatsSchema };
