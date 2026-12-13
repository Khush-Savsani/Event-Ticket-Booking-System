export const EVENTS_MESSAGES = {
  EVENT_CREATED: 'Event created successfully.',
  EVENT_UPDATED: 'Event updated successfully.',
  EVENT_DELETED: 'Event deleted successfully.',
  SEATS_ADDED: 'Seats added successfully.',
  EVENT_NOT_FOUND: 'Event not found.',
  EVENT_CODE_CONFLICT: 'An event with this event code already exists.',
  INVALID_EVENT_DATES: 'End date and time must be later than start date and time.',
  EVENT_START_MUST_BE_FUTURE: 'Start date and time must be in the future.',
  SEATS_INTEGER_OVERFLOW: 'Adding these seats exceeds the maximum supported seat limit.',
} as const;
