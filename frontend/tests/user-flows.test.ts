import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { strongPasswordSchema, trimmedNameSchema } from '../src/features/auth/auth.schemas.ts';
import { createBookingFormSchema } from '../src/features/bookings/bookings.schemas.ts';
import { eventFilterFormSchema } from '../src/features/events/events.schemas.ts';
import { BookingStatus, EventCategory, type BookingItem } from '../src/types/index.ts';
import {
  EVENT_CATEGORIES,
  canCancelBooking,
  formatDateTime,
  formatInr,
  formatTimeOnly,
  hasEventStarted,
} from '../src/utils/index.ts';

describe('Utility helpers', () => {
  it('formats 24-hour times into 12-hour AM/PM format', () => {
    const afternoon = new Date(2026, 11, 13, 14, 30, 0);
    const morning = new Date(2026, 11, 13, 9, 15, 0);
    const midnight = new Date(2026, 11, 13, 0, 0, 0);
    const noon = new Date(2026, 11, 13, 12, 0, 0);

    assert.match(formatTimeOnly(afternoon), /2:30\s*PM/);
    assert.match(formatTimeOnly(morning), /9:15\s*AM/);
    assert.match(formatTimeOnly(midnight), /12:00\s*AM/);
    assert.match(formatTimeOnly(noon), /12:00\s*PM/);
    assert.match(formatDateTime(afternoon), /13 Dec 2026.*2:30\s*PM/);
    assert.equal(formatDateTime('invalid-date'), '—');
    assert.equal(formatDateTime(null), '—');
  });

  it('formats INR currency properly', () => {
    assert.equal(formatInr(499), '₹499');
    assert.equal(formatInr(1250.5), '₹1,250.50');
    assert.equal(formatInr(null), '₹0');
  });

  it('exposes all EventCategory values without hardcoding', () => {
    assert.equal(EVENT_CATEGORIES.length, 7);
    assert.ok(EVENT_CATEGORIES.includes(EventCategory.CONCERT));
    assert.ok(EVENT_CATEGORIES.includes(EventCategory.CONFERENCE));
  });
});

describe('Cancellation eligibility rules', () => {
  const baseBooking: BookingItem = {
    id: 'booking-1',
    user_id: 'user-1',
    event_id: 'event-1',
    tickets: 2,
    total_price: 500,
    status: BookingStatus.CONFIRMED,
    booked_at: '2026-12-13T10:00:00.000Z',
    cancelled_at: null,
    created_at: '2026-12-13T10:00:00.000Z',
    updated_at: '2026-12-13T10:00:00.000Z',
    event: {
      id: 'event-1',
      event_code: 'EVT-20261225-001',
      name: 'Rock Concert',
      venue: 'Arena',
      category: EventCategory.CONCERT,
      start_date_time: new Date(Date.now() + 86_400_000).toISOString(),
      end_date_time: new Date(Date.now() + 90_000_000).toISOString(),
      ticket_price: 250,
      is_deleted: false,
    },
  };

  it('allows cancelling an upcoming CONFIRMED non-deleted event booking', () => {
    assert.equal(canCancelBooking(baseBooking), true);
  });

  it('disallows cancelling an already CANCELLED booking, started event, or deleted event', () => {
    assert.equal(canCancelBooking({ ...baseBooking, status: BookingStatus.CANCELLED }), false);
    assert.equal(
      canCancelBooking({
        ...baseBooking,
        event: { ...baseBooking.event!, is_deleted: true },
      }),
      false,
    );
    assert.equal(
      canCancelBooking({
        ...baseBooking,
        event: {
          ...baseBooking.event!,
          start_date_time: new Date(Date.now() - 10_000).toISOString(),
        },
      }),
      false,
    );
    assert.equal(hasEventStarted(new Date(Date.now() - 1000).toISOString()), true);
  });
});

describe('Zod validation schemas', () => {
  it('validates booking ticket quantity against available seats', () => {
    const schema = createBookingFormSchema(5);

    assert.equal(schema.safeParse({ tickets: 3 }).success, true);
    assert.equal(schema.safeParse({ tickets: 0 }).success, false);
    assert.equal(schema.safeParse({ tickets: -1 }).success, false);
    assert.equal(schema.safeParse({ tickets: 1.5 }).success, false);
    assert.equal(schema.safeParse({ tickets: 6 }).success, false);
  });

  it('validates event search filter price and date ranges', () => {
    assert.equal(
      eventFilterFormSchema.safeParse({ minPrice: '100', maxPrice: '500' }).success,
      true,
    );
    assert.equal(
      eventFilterFormSchema.safeParse({ minPrice: '500', maxPrice: '100' }).success,
      false,
    );
    assert.equal(
      eventFilterFormSchema.safeParse({ startDate: '2026-12-30', endDate: '2026-12-20' }).success,
      false,
    );
  });

  it('validates profile name and strong password rules', () => {
    assert.equal(trimmedNameSchema.safeParse('  John Doe  ').success, true);
    assert.equal(trimmedNameSchema.safeParse('John   Doe').success, false);
    assert.equal(strongPasswordSchema.safeParse('StrongPass1!').success, true);
    assert.equal(strongPasswordSchema.safeParse('weak').success, false);
  });
});
