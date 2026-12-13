import { z } from 'zod';
import { cancelBookingSchema } from '@/bookings/schemas/cancel-booking.schema.js';

export type CancelBookingDto = z.infer<typeof cancelBookingSchema>;
export { cancelBookingSchema };
