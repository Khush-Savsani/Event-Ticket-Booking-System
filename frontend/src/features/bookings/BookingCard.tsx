import { AlertCircle, Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { BookingStatusBadge, CategoryBadge } from '../../components';
import type { BookingItem } from '../../types';
import { canCancelBooking, formatDateTime, formatEventDateRange, formatInr } from '../../utils';

interface BookingCardProps {
  booking: BookingItem;
  onRequestCancel: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  const isCancellable = canCancelBooking(booking);
  const event = booking.event;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-slate-300">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookingStatusBadge status={booking.status} />
            {event && <CategoryBadge category={event.category} />}
            {event?.is_deleted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <AlertCircle className="h-3.5 w-3.5" />
                Event Cancelled / Removed
              </span>
            )}
          </div>

          {event && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-600">
              {event.event_code}
            </span>
          )}
        </div>

        <h3 className="text-lg font-bold text-slate-900">
          {event?.name ?? 'Event Details Unavailable'}
        </h3>

        <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-600 sm:grid-cols-2">
          {event && (
            <>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{event.venue}</span>
              </div>
              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{formatEventDateRange(event.start_date_time, event.end_date_time)}</span>
              </div>
            </>
          )}

          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              <strong className="font-semibold text-slate-900">{booking.tickets}</strong>{' '}
              {booking.tickets === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>

          <div className="text-slate-500">
            Booked on:{' '}
            <span className="font-medium text-slate-700">{formatDateTime(booking.booked_at)}</span>
          </div>

          {booking.cancelled_at && (
            <div className="text-rose-600 sm:col-span-2">
              Cancelled on:{' '}
              <span className="font-medium">{formatDateTime(booking.cancelled_at)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Total Paid</p>
          <p className="text-xl font-bold text-slate-900">{formatInr(booking.total_price)}</p>
        </div>

        {isCancellable && (
          <button
            type="button"
            onClick={() => onRequestCancel(booking)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
          >
            <XCircle className="h-4 w-4" />
            Cancel Booking
          </button>
        )}
      </div>
    </article>
  );
}
