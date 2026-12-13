import { Calendar, Loader2, MapPin, Ticket, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ConfirmationModal } from '../../components';
import { useToast } from '../../hooks';
import { ApiClientError, eventsService } from '../../services';
import {
  EventCategory,
  type CreateEventPayload,
  type EventItem,
  type UpdateEventPayload,
} from '../../types';
import {
  EVENT_CATEGORIES,
  fromDateTimeLocalInputValue,
  getCategoryMeta,
  toDateTimeLocalInputValue,
} from '../../utils';
import {
  buildUpdateEventPayload,
  createAdminEventFormSchema,
  updateAdminEventFormSchema,
} from './admin.schemas';

interface CreateEditEventModalProps {
  isOpen: boolean;
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (savedEvent: EventItem) => void;
}

interface EventFormState {
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: string;
  end_date_time: string;
  ticket_price: string;
  seats_available: string;
}

type EventFormErrors = Partial<Record<keyof EventFormState, string>>;

function getInitialFormState(event: EventItem | null): EventFormState {
  if (!event) {
    return {
      name: '',
      venue: '',
      category: EventCategory.CONCERT,
      start_date_time: '',
      end_date_time: '',
      ticket_price: '0',
      seats_available: '100',
    };
  }

  return {
    name: event.name,
    venue: event.venue,
    category: event.category,
    start_date_time: toDateTimeLocalInputValue(event.start_date_time),
    end_date_time: toDateTimeLocalInputValue(event.end_date_time),
    ticket_price: String(event.ticket_price),
    seats_available: String(event.seats_available),
  };
}

export function CreateEditEventModal({
  isOpen,
  event,
  onClose,
  onSuccess,
}: CreateEditEventModalProps) {
  const { showToast } = useToast();
  const isEditMode = Boolean(event);

  const [form, setForm] = useState<EventFormState>(() => getInitialFormState(event));
  const [fieldErrors, setFieldErrors] = useState<EventFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingUpdatePayload, setPendingUpdatePayload] = useState<UpdateEventPayload | null>(null);

  if (!isOpen) {
    return null;
  }

  function updateField<K extends keyof EventFormState>(key: K, value: EventFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSubmitError(null);
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);

    if (!isEditMode) {
      const parsed = createAdminEventFormSchema.safeParse({
        name: form.name,
        venue: form.venue,
        category: form.category,
        start_date_time: form.start_date_time,
        end_date_time: form.end_date_time,
        ticket_price: form.ticket_price,
        seats_available: form.seats_available,
      });

      if (!parsed.success) {
        const nextErrors: EventFormErrors = {};
        for (const issue of parsed.error.issues) {
          const pathKey = issue.path[0] as keyof EventFormState | undefined;
          if (pathKey && !nextErrors[pathKey]) {
            nextErrors[pathKey] = issue.message;
          }
        }
        setFieldErrors(nextErrors);
        return;
      }

      const payload: CreateEventPayload = {
        name: parsed.data.name,
        venue: parsed.data.venue,
        category: parsed.data.category,
        start_date_time: fromDateTimeLocalInputValue(parsed.data.start_date_time),
        end_date_time: fromDateTimeLocalInputValue(parsed.data.end_date_time),
        ticket_price: parsed.data.ticket_price,
        seats_available: parsed.data.seats_available,
      };

      setFieldErrors({});
      setIsSubmitting(true);
      try {
        const response = await eventsService.createEvent(payload);
        showToast(
          `${response.message} (Code: ${response.event.event_code})`,
          'success',
        );
        onSuccess(response.event);
        onClose();
      } catch (error) {
        const msg =
          error instanceof ApiClientError
            ? error.message
            : 'Unable to create event. Please try again.';
        setSubmitError(msg);
        showToast(msg, 'error');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!event) return;

    const parsed = updateAdminEventFormSchema.safeParse({
      name: form.name,
      venue: form.venue,
      category: form.category,
      start_date_time: form.start_date_time,
      end_date_time: form.end_date_time,
      ticket_price: form.ticket_price,
    });

    if (!parsed.success) {
      const nextErrors: EventFormErrors = {};
      for (const issue of parsed.error.issues) {
        const pathKey = issue.path[0] as keyof EventFormState | undefined;
        if (pathKey && !nextErrors[pathKey]) {
          nextErrors[pathKey] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    const payload = buildUpdateEventPayload(event, parsed.data);
    if (Object.keys(payload).length === 0) {
      setSubmitError('At least one field must be modified before saving changes.');
      return;
    }

    setFieldErrors({});
    setPendingUpdatePayload(payload);
  }

  async function handleConfirmUpdate() {
    if (!event || !pendingUpdatePayload || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await eventsService.updateEvent(event.id, pendingUpdatePayload);
      showToast(response.message, 'success');
      setPendingUpdatePayload(null);
      onSuccess(response.event);
      onClose();
    } catch (error) {
      setPendingUpdatePayload(null);
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to update event. Please try again.';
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
      aria-labelledby="create-edit-event-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="create-edit-event-title" className="text-xl font-bold text-slate-900">
              {isEditMode ? 'Edit Event' : 'Create New Event'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isEditMode
                ? 'Update event details below. Event code and seat counts remain protected.'
                : 'Fill in the event details. A unique event code will be generated automatically.'}
            </p>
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

        {isEditMode && event && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            <div>
              Event Code:{' '}
              <span className="font-mono font-semibold text-slate-900">{event.event_code}</span>
            </div>
            <div>
              Current Available Seats:{' '}
              <span className="font-semibold text-indigo-700">{event.seats_available}</span>
            </div>
          </div>
        )}

        {submitError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {submitError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="event-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                Event Name
              </label>
              <input
                id="event-name"
                type="text"
                maxLength={150}
                disabled={isSubmitting}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Sunburn Arena Night"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-venue" className="mb-1.5 block text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  Venue
                </span>
              </label>
              <input
                id="event-venue"
                type="text"
                maxLength={200}
                disabled={isSubmitting}
                value={form.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="e.g. Mahalaxmi Racecourse, Mumbai"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.venue && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.venue}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-category" className="mb-1.5 block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="event-category"
                disabled={isSubmitting}
                value={form.category}
                onChange={(e) => updateField('category', e.target.value as EventCategory)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              >
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {getCategoryMeta(category).label}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-start" className="mb-1.5 block text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Start Date &amp; Time
                </span>
              </label>
              <input
                id="event-start"
                type="datetime-local"
                disabled={isSubmitting}
                value={form.start_date_time}
                onChange={(e) => updateField('start_date_time', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.start_date_time && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.start_date_time}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="event-end" className="mb-1.5 block text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  End Date &amp; Time
                </span>
              </label>
              <input
                id="event-end"
                type="datetime-local"
                disabled={isSubmitting}
                value={form.end_date_time}
                onChange={(e) => updateField('end_date_time', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.end_date_time && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.end_date_time}
                </p>
              )}
            </div>

            <div className={isEditMode ? 'sm:col-span-2' : ''}>
              <label htmlFor="event-price" className="mb-1.5 block text-sm font-medium text-slate-700">
                Ticket Price (₹)
              </label>
              <input
                id="event-price"
                type="number"
                min={0}
                step="0.01"
                disabled={isSubmitting}
                value={form.ticket_price}
                onChange={(e) => updateField('ticket_price', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.ticket_price && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.ticket_price}</p>
              )}
            </div>

            {!isEditMode && (
              <div>
                <label htmlFor="event-seats" className="mb-1.5 block text-sm font-medium text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Ticket className="h-3.5 w-3.5 text-slate-400" />
                    Initial Available Seats
                  </span>
                </label>
                <input
                  id="event-seats"
                  type="number"
                  min={1}
                  step={1}
                  disabled={isSubmitting}
                  value={form.seats_available}
                  onChange={(e) => updateField('seats_available', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
                {fieldErrors.seats_available && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {fieldErrors.seats_available}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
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
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? isEditMode
                  ? 'Saving...'
                  : 'Creating...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Create Event'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmationModal
        isOpen={Boolean(pendingUpdatePayload)}
        title="Confirm Event Changes"
        message={
          event
            ? `Are you sure you want to save the updated details for "${event.name}" (${event.event_code})?`
            : ''
        }
        confirmLabel="Yes, Save Changes"
        cancelLabel="Go Back"
        isLoading={isSubmitting}
        variant="primary"
        onConfirm={() => void handleConfirmUpdate()}
        onCancel={() => {
          if (!isSubmitting) {
            setPendingUpdatePayload(null);
          }
        }}
      />
    </div>
  );
}
