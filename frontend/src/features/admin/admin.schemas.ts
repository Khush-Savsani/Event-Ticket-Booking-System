import { z } from 'zod';
import { EventCategory, type EventItem, type UpdateEventPayload } from '../../types/index.ts';
import { fromDateTimeLocalInputValue, toDateTimeLocalInputValue } from '../../utils/index.ts';

export const MAX_PG_INT = 2_147_483_647;
export const MAX_TICKET_PRICE = 99_999_999.99;

export const adminEventNameSchema = z
  .string({ error: 'Event name is required' })
  .trim()
  .min(1, 'Event name must not be empty')
  .max(150, 'Event name must not exceed 150 characters');

export const adminEventVenueSchema = z
  .string({ error: 'Event venue is required' })
  .trim()
  .min(1, 'Event venue must not be empty')
  .max(200, 'Event venue must not exceed 200 characters');

export const adminEventCategorySchema = z.enum(EventCategory, {
  error: 'Invalid event category',
});

export const adminTicketPriceSchema = z.coerce
  .number({ error: 'Ticket price is required' })
  .finite('Ticket price must be a valid number')
  .min(0, 'Ticket price must be at least 0')
  .max(MAX_TICKET_PRICE, 'Ticket price exceeds maximum allowed value');

const localDateTimeStringSchema = z
  .string({ error: 'Date and time is required' })
  .trim()
  .min(1, 'Date and time is required')
  .refine((val) => !Number.isNaN(new Date(val).getTime()), {
    message: 'Invalid date and time format',
  });

const sharedEventFormFields = {
  name: adminEventNameSchema,
  venue: adminEventVenueSchema,
  category: adminEventCategorySchema,
  start_date_time: localDateTimeStringSchema,
  end_date_time: localDateTimeStringSchema,
  ticket_price: adminTicketPriceSchema,
};

function withFutureAndEndValidation<
  T extends z.ZodType<{ start_date_time: string; end_date_time: string }>,
>(schema: T) {
  return schema
    .refine((data) => new Date(data.start_date_time).getTime() > Date.now(), {
      message: 'Start date and time must be in the future',
      path: ['start_date_time'],
    })
    .refine(
      (data) =>
        new Date(data.end_date_time).getTime() > new Date(data.start_date_time).getTime(),
      {
        message: 'End date and time must be later than start date and time',
        path: ['end_date_time'],
      },
    );
}

export const createAdminEventFormSchema = withFutureAndEndValidation(
  z.object({
    ...sharedEventFormFields,
    seats_available: z.coerce
      .number({ error: 'Seats available is required' })
      .int('Seats available must be a whole number')
      .min(1, 'Seats available must be at least 1')
      .max(MAX_PG_INT, 'Seats available exceeds maximum integer limit'),
  }),
);

export const updateAdminEventFormSchema = withFutureAndEndValidation(
  z.object(sharedEventFormFields),
);

export function addSeatsFormSchema(currentSeats: number) {
  return z
    .object({
      seats: z.coerce
        .number({ error: 'Seats count is required' })
        .int('Seats must be a whole number')
        .min(1, 'Seats must be at least 1')
        .max(MAX_PG_INT, 'Seats exceeds maximum integer limit'),
    })
    .refine((data) => currentSeats + data.seats <= MAX_PG_INT, {
      message: `Total seats cannot exceed ${MAX_PG_INT.toLocaleString()}`,
      path: ['seats'],
    });
}

export type CreateAdminEventFormInput = z.infer<typeof createAdminEventFormSchema>;
export type UpdateAdminEventFormInput = z.infer<typeof updateAdminEventFormSchema>;

export function buildUpdateEventPayload(
  original: EventItem,
  nextValues: UpdateAdminEventFormInput,
): UpdateEventPayload {
  const payload: UpdateEventPayload = {};

  if (nextValues.name !== original.name) {
    payload.name = nextValues.name;
  }
  if (nextValues.venue !== original.venue) {
    payload.venue = nextValues.venue;
  }
  if (nextValues.category !== original.category) {
    payload.category = nextValues.category;
  }

  const originalStartLocal = toDateTimeLocalInputValue(original.start_date_time);
  if (nextValues.start_date_time !== originalStartLocal) {
    payload.start_date_time = fromDateTimeLocalInputValue(nextValues.start_date_time);
  }

  const originalEndLocal = toDateTimeLocalInputValue(original.end_date_time);
  if (nextValues.end_date_time !== originalEndLocal) {
    payload.end_date_time = fromDateTimeLocalInputValue(nextValues.end_date_time);
  }

  if (nextValues.ticket_price !== Number(original.ticket_price)) {
    payload.ticket_price = nextValues.ticket_price;
  }

  return payload;
}
