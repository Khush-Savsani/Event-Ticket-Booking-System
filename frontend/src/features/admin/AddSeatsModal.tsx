import { Loader2, PlusCircle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ConfirmationModal } from '../../components';
import { useToast } from '../../hooks';
import { ApiClientError, eventsService } from '../../services';
import type { EventItem } from '../../types';
import { addSeatsFormSchema } from './admin.schemas';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (updatedEvent: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onSuccess }: AddSeatsModalProps) {
  const { showToast } = useToast();
  const [seatsInput, setSeatsInput] = useState('10');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSeats, setPendingSeats] = useState<number | null>(null);

  if (!event) {
    return null;
  }

  const parsedPreview = Number(seatsInput);
  const validPreview =
    Number.isInteger(parsedPreview) && parsedPreview >= 1
      ? event.seats_available + parsedPreview
      : null;

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!event || isSubmitting) {
      return;
    }

    setSubmitError(null);
    const schema = addSeatsFormSchema(event.seats_available);
    const parsed = schema.safeParse({ seats: seatsInput });

    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid seat count');
      return;
    }

    setValidationError(null);
    setPendingSeats(parsed.data.seats);
  }

  async function handleConfirmAddSeats() {
    if (!event || pendingSeats === null || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await eventsService.addSeats(event.id, { seats: pendingSeats });
      showToast(response.message, 'success');
      setPendingSeats(null);
      onSuccess(response.event);
      onClose();
    } catch (error) {
      setPendingSeats(null);
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to add seats. Please try again.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="add-seats-modal-title" className="text-lg font-bold text-slate-900">
              Add Available Seats
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{event.name}</p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">Current Available Seats</span>
          <span className="font-bold text-slate-900">{event.seats_available}</span>
        </div>

        {submitError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="additional-seats" className="mb-1.5 block text-sm font-medium text-slate-700">
              Additional Seats to Add
            </label>
            <input
              id="additional-seats"
              type="number"
              min={1}
              step={1}
              disabled={isSubmitting}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                setValidationError(null);
                setSubmitError(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
            {validationError && (
              <p className="mt-1 text-xs font-medium text-rose-600">{validationError}</p>
            )}
          </div>

          {validPreview !== null && (
            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2.5 text-sm">
              <span className="font-medium text-indigo-900">New Total Available Seats</span>
              <span className="font-bold text-indigo-700">{validPreview}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="h-4 w-4" />
              )}
              {isSubmitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmationModal
        isOpen={pendingSeats !== null}
        title="Confirm Adding Seats"
        message={
          pendingSeats !== null
            ? `Are you sure you want to add ${pendingSeats} ${pendingSeats === 1 ? 'seat' : 'seats'} to "${event.name}"? Available seats will increase from ${event.seats_available} to ${event.seats_available + pendingSeats}.`
            : ''
        }
        confirmLabel="Yes, Add Seats"
        cancelLabel="Go Back"
        isLoading={isSubmitting}
        variant="primary"
        onConfirm={() => void handleConfirmAddSeats()}
        onCancel={() => {
          if (!isSubmitting) {
            setPendingSeats(null);
          }
        }}
      />
    </div>
  );
}
