import { CalendarPlus, CalendarX, Layers, ShieldCheck, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  CardGridSkeleton,
  ConfirmationModal,
  EmptyState,
  ErrorState,
  Pagination,
} from '../../components';
import {
  AddSeatsModal,
  CreateEditEventModal,
  EventManagementList,
} from '../../features/admin';
import { EventSearchBar } from '../../features/events';
import { useDebounce, useToast } from '../../hooks';
import { ApiClientError, eventsService } from '../../services';
import { type EventCategory, type EventItem, type PaginationMeta, type SearchEventsParams } from '../../types';
import { EVENT_CATEGORIES, getCategoryMeta } from '../../utils';

const PAGE_LIMIT = 10;

export function AdminEventsPage() {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const debouncedSearch = useDebounce(search, 350);

  const loadEvents = useCallback(async () => {
    setErrorMessage(null);
    setIsLoading(true);

    const trimmedSearch = debouncedSearch.trim();
    const hasFilters = Boolean(trimmedSearch || category);

    try {
      let response;
      if (!hasFilters) {
        response = await eventsService.getUpcomingEvents(page, PAGE_LIMIT);
      } else {
        const params: SearchEventsParams = {
          page,
          limit: PAGE_LIMIT,
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
          ...(category ? { category } : {}),
        };
        response = await eventsService.searchEvents(params);
      }

      setEvents(response.data);
      setMeta(response.meta);
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Failed to load events. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, category, page, reloadTick]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function refreshEvents() {
    setReloadTick((tick) => tick + 1);
  }

  function handleSearchChange(nextSearch: string) {
    setPage(1);
    setSearch(nextSearch);
  }

  function handleCategoryChange(nextCategory: EventCategory | '') {
    setPage(1);
    setCategory(nextCategory);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmDelete() {
    if (!deletingEvent || isDeleting) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await eventsService.deleteEvent(deletingEvent.id);
      showToast(response.message, 'success');
      setDeletingEvent(null);
      if (events.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        refreshEvents();
      }
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to delete this event. Please try again.';
      showToast(msg, 'error');
    } finally {
      setIsDeleting(false);
    }
  }

  const pageSeatsTotal = events.reduce((sum, ev) => sum + ev.seats_available, 0);
  const pageSoldOutCount = events.filter((ev) => ev.seats_available === 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 px-6 py-7 text-white shadow-lg sm:flex-row sm:items-center sm:px-8">
        <div>
          <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Control Center
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Manage Events
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Create upcoming events, adjust ticket pricing, add seats, or remove cancelled listings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-950 shadow-sm transition-colors hover:bg-indigo-50"
        >
          <CalendarPlus className="h-4 w-4 text-indigo-600" />
          Create Event
        </button>
      </section>

      {/* Summary Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Matching Events</p>
            <p className="text-xl font-bold text-slate-900">{meta.total}</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Available Seats (This Page)</p>
            <p className="text-xl font-bold text-slate-900">{pageSeatsTotal.toLocaleString()}</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <CalendarX className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Sold Out (This Page)</p>
            <p className="text-xl font-bold text-slate-900">{pageSoldOutCount}</p>
          </div>
        </div>
      </section>

      {/* Search & Category Filter */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <EventSearchBar value={search} onChange={handleSearchChange} />
        </div>

        <div className="w-full sm:w-56">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value as EventCategory | '')}
            className="w-full cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {getCategoryMeta(cat).label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Event List */}
      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : errorMessage ? (
        <ErrorState message={errorMessage} onRetry={() => void loadEvents()} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarX className="h-6 w-6" />}
          title="No upcoming events found"
          description={
            search.trim() || category
              ? 'No events match your current search or category filter.'
              : 'Get started by creating your first upcoming event.'
          }
          action={
            search.trim() || category ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('');
                  setPage(1);
                }}
                className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Create Event
              </button>
            )
          }
        />
      ) : (
        <>
          <EventManagementList
            events={events}
            onEdit={setEditingEvent}
            onAddSeats={setSeatsEvent}
            onDelete={setDeletingEvent}
          />

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        </>
      )}

      {/* Create / Edit Modal */}
      <CreateEditEventModal
        key={editingEvent ? `edit-${editingEvent.id}` : isCreateOpen ? 'create-open' : 'closed'}
        isOpen={isCreateOpen || Boolean(editingEvent)}
        event={editingEvent}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingEvent(null);
        }}
        onSuccess={() => refreshEvents()}
      />

      {/* Add Seats Modal */}
      <AddSeatsModal
        key={seatsEvent ? `seats-${seatsEvent.id}` : 'seats-closed'}
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onSuccess={() => refreshEvents()}
      />

      {/* Soft Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deletingEvent)}
        title="Delete Event?"
        message={
          deletingEvent
            ? `Are you sure you want to delete "${deletingEvent.name}" (${deletingEvent.event_code})? This will remove the event from active listings and automatically cancel any confirmed bookings for it.`
            : ''
        }
        confirmLabel="Yes, Delete Event"
        cancelLabel="Keep Event"
        isLoading={isDeleting}
        variant="danger"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!isDeleting) {
            setDeletingEvent(null);
          }
        }}
      />
    </div>
  );
}
