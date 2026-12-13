import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_PG_INT,
  addSeatsFormSchema,
  buildUpdateEventPayload,
  createAdminEventFormSchema,
  updateAdminEventFormSchema,
} from '../src/features/admin/admin.schemas.ts';
import { strongPasswordSchema, trimmedNameSchema } from '../src/features/auth/auth.schemas.ts';
import { createBookingFormSchema } from '../src/features/bookings/bookings.schemas.ts';
import { eventFilterFormSchema } from '../src/features/events/events.schemas.ts';
import { BookingStatus, EventCategory, type BookingItem, type EventItem } from '../src/types/index.ts';
import {
  EVENT_CATEGORIES,
  canCancelBooking,
  formatDateTime,
  formatInr,
  formatTimeOnly,
  fromDateTimeLocalInputValue,
  hasEventStarted,
  toDateTimeLocalInputValue,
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

describe('Admin event validation and date/time conversion', () => {
  it('converts ISO timestamps to datetime-local and back without shifting time', () => {
    const originalIso = '2027-05-15T14:30:00.000Z';
    const localInput = toDateTimeLocalInputValue(originalIso);
    assert.match(localInput, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    const roundTrippedIso = fromDateTimeLocalInputValue(localInput);
    assert.equal(new Date(roundTrippedIso).getTime(), new Date(originalIso).getTime());
    assert.equal(toDateTimeLocalInputValue(null), '');
  });

  it('validates Create Event rules matching backend constraints', () => {
    const futureStart = toDateTimeLocalInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000));
    const futureEnd = toDateTimeLocalInputValue(new Date(Date.now() + 26 * 60 * 60 * 1000));
    const pastStart = toDateTimeLocalInputValue(new Date(Date.now() - 60 * 60 * 1000));

    assert.equal(
      createAdminEventFormSchema.safeParse({
        name: 'Tech Summit',
        venue: 'Mumbai Expo',
        category: EventCategory.CONFERENCE,
        start_date_time: futureStart,
        end_date_time: futureEnd,
        ticket_price: '499',
        seats_available: '150',
      }).success,
      true,
    );

    // Past start date rejected
    assert.equal(
      createAdminEventFormSchema.safeParse({
        name: 'Tech Summit',
        venue: 'Mumbai Expo',
        category: EventCategory.CONFERENCE,
        start_date_time: pastStart,
        end_date_time: futureEnd,
        ticket_price: '499',
        seats_available: '150',
      }).success,
      false,
    );

    // End before start rejected
    assert.equal(
      createAdminEventFormSchema.safeParse({
        name: 'Tech Summit',
        venue: 'Mumbai Expo',
        category: EventCategory.CONFERENCE,
        start_date_time: futureEnd,
        end_date_time: futureStart,
        ticket_price: '499',
        seats_available: '150',
      }).success,
      false,
    );

    // Zero seats or negative price rejected
    assert.equal(
      createAdminEventFormSchema.safeParse({
        name: 'Tech Summit',
        venue: 'Mumbai Expo',
        category: EventCategory.CONFERENCE,
        start_date_time: futureStart,
        end_date_time: futureEnd,
        ticket_price: '-1',
        seats_available: '0',
      }).success,
      false,
    );
  });

  it('validates Update Event and builds minimal partial payload without immutable fields', () => {
    const futureStartIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const futureEndIso = new Date(Date.now() + 50 * 60 * 60 * 1000).toISOString();

    const originalEvent: EventItem = {
      id: '11111111-1111-4111-8111-111111111111',
      event_code: 'EVT-20270101-001',
      name: 'Original Name',
      venue: 'Original Venue',
      category: EventCategory.CONCERT,
      start_date_time: futureStartIso,
      end_date_time: futureEndIso,
      ticket_price: 250,
      seats_available: 100,
      created_at: futureStartIso,
      updated_at: futureStartIso,
    };

    const parsed = updateAdminEventFormSchema.safeParse({
      name: 'Updated Name',
      venue: 'Original Venue',
      category: EventCategory.CONCERT,
      start_date_time: toDateTimeLocalInputValue(futureStartIso),
      end_date_time: toDateTimeLocalInputValue(futureEndIso),
      ticket_price: '300',
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      const payload = buildUpdateEventPayload(originalEvent, parsed.data);
      assert.deepEqual(payload, { name: 'Updated Name', ticket_price: 300 });
      assert.equal('event_code' in payload, false);
      assert.equal('seats_available' in payload, false);
    }
  });

  it('validates Add Seats quantity and PostgreSQL integer overflow', () => {
    const schema = addSeatsFormSchema(100);
    assert.equal(schema.safeParse({ seats: '25' }).success, true);
    assert.equal(schema.safeParse({ seats: '0' }).success, false);
    assert.equal(schema.safeParse({ seats: '-5' }).success, false);
    assert.equal(schema.safeParse({ seats: '1.5' }).success, false);
    assert.equal(schema.safeParse({ seats: String(MAX_PG_INT) }).success, false);
  });
});
