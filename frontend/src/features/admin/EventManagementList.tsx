import { Calendar, MapPin, Pencil, PlusCircle, Ticket, Trash2 } from 'lucide-react';
import { CategoryBadge } from '../../components';
import type { EventItem } from '../../types';
import { formatEventDateRange, formatInr } from '../../utils';

interface EventManagementListProps {
  events: EventItem[];
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function EventManagementList({
  events,
  onEdit,
  onAddSeats,
  onDelete,
}: EventManagementListProps) {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Event</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Venue</th>
                <th className="px-4 py-3.5">Schedule</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-900">{event.name}</div>
                    <div className="mt-0.5 font-mono text-xs text-slate-500">
                      {event.event_code}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <CategoryBadge category={event.category} />
                  </td>
                  <td className="max-w-xs px-4 py-4 text-slate-600">
                    <span className="line-clamp-2">{event.venue}</span>
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    <span className="whitespace-nowrap">
                      {formatEventDateRange(event.start_date_time, event.end_date_time)}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-semibold text-slate-900">
                    {formatInr(event.ticket_price)}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        event.seats_available === 0
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {event.seats_available}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(event)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                        aria-label={`Edit ${event.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddSeats(event)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                        aria-label={`Add seats to ${event.name}`}
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(event)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        aria-label={`Delete ${event.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile / Tablet Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
        {events.map((event) => (
          <article
            key={event.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <CategoryBadge category={event.category} />
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                  {event.event_code}
                </span>
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">{event.name}</h3>
              <div className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="line-clamp-1">{event.venue}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{formatEventDateRange(event.start_date_time, event.end_date_time)}</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold text-slate-900">{formatInr(event.ticket_price)}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Ticket className="h-3.5 w-3.5 text-indigo-500" />
                    {event.seats_available} seats
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
              <button
                type="button"
                onClick={() => onEdit(event)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onAddSeats(event)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Add Seats
              </button>
              <button
                type="button"
                onClick={() => onDelete(event)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
