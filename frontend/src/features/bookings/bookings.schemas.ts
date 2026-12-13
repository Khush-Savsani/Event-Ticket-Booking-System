import { z } from 'zod';

export function createBookingFormSchema(maxSeats: number) {
  return z.strictObject({
    tickets: z
      .number({ error: 'Please enter a valid whole number of tickets' })
      .int('Tickets must be a whole number')
      .min(1, 'Select at least 1 ticket')
      .max(maxSeats, `Only ${maxSeats} seats available`),
  });
}
