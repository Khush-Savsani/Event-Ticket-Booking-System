import { z } from 'zod';
import { createBookingSchema } from '@/bookings/schemas/create-booking.schema.js';

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
export { createBookingSchema };
