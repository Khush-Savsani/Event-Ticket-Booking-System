export const BOOKINGS_MESSAGES = {
  BOOKING_CREATED: 'Tickets booked successfully.',
  BOOKING_CANCELLED: 'Booking cancelled successfully.',
  EVENT_NOT_FOUND: 'Event not found.',
  EVENT_ALREADY_STARTED: 'Cannot book tickets for an event that has already started.',
  INSUFFICIENT_SEATS: 'Insufficient seats available for this event.',
  BOOKING_NOT_FOUND: 'Booking not found.',
  BOOKING_FORBIDDEN: 'You are not allowed to cancel this booking.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  CANNOT_CANCEL_STARTED_EVENT: 'Cannot cancel a booking after the event has started.',
  CANNOT_CANCEL_DELETED_EVENT_BOOKING: 'This booking cannot be cancelled because the event was cancelled.',
} as const;
