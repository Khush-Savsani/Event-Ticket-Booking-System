import { z } from 'zod';
import { createEventSchema } from '@/events/schemas/create-event.schema.js';

export type CreateEventDto = z.infer<typeof createEventSchema>;
export { createEventSchema };
