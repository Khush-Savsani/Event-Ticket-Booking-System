import { z } from 'zod';
import { updateEventSchema } from '@/events/schemas/update-event.schema.js';

export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export { updateEventSchema };
