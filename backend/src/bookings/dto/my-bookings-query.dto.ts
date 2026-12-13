import { z } from 'zod';
import { myBookingsQuerySchema } from '@/bookings/schemas/my-bookings-query.schema.js';

export type MyBookingsQueryDto = z.infer<typeof myBookingsQuerySchema>;
export { myBookingsQuerySchema };
