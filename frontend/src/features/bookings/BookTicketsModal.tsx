import { Calendar, Loader2, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CategoryBadge, ConfirmationModal } from '../../components';
import { useToast } from '../../hooks';
import { ApiClientError, bookingsService } from '../../services';
import type { EventItem } from '../../types';
import { formatEventDateRange, formatInr } from '../../utils';
import { createBookingFormSchema } from './bookings.schemas';

interface BookTicketsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (eventId: string, bookedTickets: number) => void;
}

export function BookTicketsModal({ event, onClose, onSuccess }: BookTicketsModalProps) {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  if (!event) {
    return null;
  }

  const maxSeats = Math.max(0, event.seats_available);
  const totalAmount = event.ticket_price * (Number.isFinite(tickets) ? tickets : 0);

  function updateQuantity(nextQty: number) {
    setValidationError(null);
    setSubmitError(null);
    setTickets(nextQty);
  }

  function handleRequestConfirm(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!event || isSubmitting) {
      return;
    }

    setSubmitError(null);
    const schema = createBookingFormSchema(maxSeats);
    const parsed = schema.safeParse({ tickets });

    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid ticket quantity');
      return;
    }

    setValidationError(null);
    setShowConfirmation(true);
  }

  async function handleFinalBook() {
    if (!event || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await bookingsService.bookTickets(event.id, { tickets });
      showToast(response.message, 'success');
      setShowConfirmation(false);
      onSuccess(event.id, tickets);
      onClose();
    } catch (error) {
      setShowConfirmation(false);
      if (error instanceof ApiClientError) {
        setSubmitError(error.message);
        showToast(error.message, 'error');
      } else {
        setSubmitError('Unable to complete booking. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <CategoryBadge category={event.category} />
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {event.event_code}
              </span>
            </div>
            <h2 id="book-modal-title" className="text-xl font-bold text-slate-900">
              {event.name}
            </h2>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close booking modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>{formatEventDateRange(event.start_date_time, event.end_date_time)}</span>
          </div>
          <div className="flex items-center justify-between pt-1 text-slate-700">
            <span>Price per ticket</span>
            <span className="font-semibold text-slate-900">{formatInr(event.ticket_price)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-700">
            <span>Available seats</span>
            <span className="font-semibold text-indigo-700">{event.seats_available}</span>
          </div>
        </div>

        {submitError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {submitError}
          </div>
        )}

        <form onSubmit={handleRequestConfirm} className="mt-5 space-y-5">
          <div>
            <label htmlFor="booking-tickets" className="mb-2 block text-sm font-semibold text-slate-800">
              Select Number of Tickets
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isSubmitting || tickets <= 1}
                onClick={() => updateQuantity(Math.max(1, tickets - 1))}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease tickets"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                id="booking-tickets"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                disabled={isSubmitting}
                value={Number.isNaN(tickets) ? '' : tickets}
                onChange={(e) => updateQuantity(e.target.value === '' ? 0 : Number(e.target.value))}
                className="h-10 w-24 rounded-xl border border-slate-300 bg-white text-center text-base font-bold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />

              <button
                type="button"
                disabled={isSubmitting || tickets >= maxSeats}
                onClick={() => updateQuantity(Math.min(maxSeats, tickets + 1))}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase tickets"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {validationError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{validationError}</p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Total Amount</span>
            <span className="text-xl font-bold text-indigo-700">{formatInr(totalAmount)}</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || maxSeats <= 0}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Booking...
                </>
              ) : (
                <>
                  <Ticket className="h-4 w-4" />
                  Confirm Booking
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <ConfirmationModal
        isOpen={showConfirmation}
        title="Confirm Your Booking"
        message={`Are you sure you want to book ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for "${event.name}" for a total of ${formatInr(totalAmount)}?`}
        confirmLabel="Yes, Book Tickets"
        cancelLabel="Go Back"
        isLoading={isSubmitting}
        variant="primary"
        onConfirm={() => void handleFinalBook()}
        onCancel={() => {
          if (!isSubmitting) {
            setShowConfirmation(false);
          }
        }}
      />
    </div>
  );
}
