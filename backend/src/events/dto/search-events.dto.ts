import { z } from 'zod';
import { searchEventsQuerySchema } from '@/events/schemas/search-events.schema.js';

export type SearchEventsQueryDto = z.infer<typeof searchEventsQuerySchema>;
export { searchEventsQuerySchema };
