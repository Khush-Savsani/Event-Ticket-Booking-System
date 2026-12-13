import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { CategoryBadge } from '../../components';
import type { EventItem } from '../../types';
import { formatEventDateRange, formatInr, hasEventStarted } from '../../utils';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const isSoldOut = event.seats_available <= 0;
  const isStarted = hasEventStarted(event.start_date_time);
  const isBookDisabled = isSoldOut || isStarted;
  const isLowSeats = !isSoldOut && event.seats_available <= 10;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <CategoryBadge category={event.category} />
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-600">
            {event.event_code}
          </span>
        </div>

        <h3 className="line-clamp-2 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
          {event.name}
        </h3>

        <div className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{event.venue}</span>
          </div>

          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDateRange(event.start_date_time, event.end_date_time)}</span>
          </div>

          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            {isSoldOut ? (
              <span className="font-semibold text-rose-600">Sold Out</span>
            ) : isLowSeats ? (
              <span className="font-semibold text-amber-600">
                Only {event.seats_available} seats left
              </span>
            ) : (
              <span>{event.seats_available} seats available</span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Ticket Price</p>
          <p className="text-xl font-bold text-slate-900">{formatInr(event.ticket_price)}</p>
        </div>

        <button
          type="button"
          disabled={isBookDisabled}
          onClick={() => onBook(event)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          <Ticket className="h-4 w-4" />
          {isSoldOut ? 'Sold Out' : isStarted ? 'Event Started' : 'Book'}
        </button>
      </div>
    </article>
  );
}
