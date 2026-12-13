import { CalendarX, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CardGridSkeleton, EmptyState, ErrorState, Pagination } from '../../components';
import { BookTicketsModal } from '../../features/bookings';
import {
  EventCard,
  EventFilters,
  EventSearchBar,
  PRICE_RANGE_OPTIONS,
  eventFilterFormSchema,
  type EventFilterValues,
} from '../../features/events';
import { useDebounce } from '../../hooks';
import { ApiClientError, eventsService } from '../../services';
import type { EventItem, PaginationMeta, SearchEventsParams } from '../../types';

const INITIAL_FILTERS: EventFilterValues = {
  search: '',
  category: '',
  startDate: '',
  endDate: '',
  priceRanges: [],
};

function resolvePriceBounds(selectedIds: string[]): { minPrice?: number; maxPrice?: number } {
  if (selectedIds.length === 0) return {};
  const selected = PRICE_RANGE_OPTIONS.filter((opt) => selectedIds.includes(opt.id));
  if (selected.length === 0) return {};

  const minPrice = Math.min(...selected.map((opt) => opt.min));
  const hasOpenEnded = selected.some((opt) => opt.max === null);
  const maxPrice = hasOpenEnded
    ? undefined
    : Math.max(...selected.map((opt) => opt.max ?? 0));

  return { minPrice, maxPrice };
}

const PAGE_LIMIT = 12;

export function EventsDashboardPage() {
  const [filters, setFilters] = useState<EventFilterValues>(INITIAL_FILTERS);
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
  const [filterError, setFilterError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const debouncedFilters = useDebounce(filters, 350);

  const loadEvents = useCallback(async () => {
    const trimmedSearch = debouncedFilters.search.trim();
    const { minPrice, maxPrice } = resolvePriceBounds(debouncedFilters.priceRanges);

    const parsedFilters = eventFilterFormSchema.safeParse({
      category: debouncedFilters.category,
      startDate: debouncedFilters.startDate,
      endDate: debouncedFilters.endDate,
      minPrice: minPrice !== undefined ? String(minPrice) : '',
      maxPrice: maxPrice !== undefined ? String(maxPrice) : '',
    });
    if (!parsedFilters.success) {
      setFilterError(parsedFilters.error.issues[0]?.message ?? 'Invalid filter values');
      setIsLoading(false);
      return;
    }

    setFilterError(null);
    setErrorMessage(null);
    setIsLoading(true);

    const hasActiveFilters = Boolean(
      trimmedSearch ||
        debouncedFilters.category ||
        debouncedFilters.startDate ||
        debouncedFilters.endDate ||
        debouncedFilters.priceRanges.length > 0,
    );

    try {
      let response;
      if (!hasActiveFilters) {
        response = await eventsService.getUpcomingEvents(page, PAGE_LIMIT);
      } else {
        const params: SearchEventsParams = {
          page,
          limit: PAGE_LIMIT,
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
          ...(debouncedFilters.category ? { category: debouncedFilters.category } : {}),
          ...(debouncedFilters.startDate ? { startDate: debouncedFilters.startDate } : {}),
          ...(debouncedFilters.endDate ? { endDate: debouncedFilters.endDate } : {}),
          ...(minPrice !== undefined ? { minPrice } : {}),
          ...(maxPrice !== undefined ? { maxPrice } : {}),
        };
        response = await eventsService.searchEvents(params);
      }

      setEvents(response.data);
      setMeta(response.meta);
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Failed to load upcoming events. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedFilters, page, reloadTick]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function handleFilterChange(patch: Partial<EventFilterValues>) {
    setPage(1);
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  function handleResetFilters() {
    setPage(1);
    setFilters(INITIAL_FILTERS);
    setFilterError(null);
  }

  function handleBookingSuccess(eventId: string, bookedTickets: number) {
    setEvents((prev) =>
      prev.map((item) =>
        item.id === eventId
          ? { ...item, seats_available: Math.max(0, item.seats_available - bookedTickets) }
          : item,
      ),
    );
    setReloadTick((tick) => tick + 1);
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 px-6 py-8 text-white shadow-lg sm:px-8 sm:py-10">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Live Events Marketplace
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Discover Upcoming Events
          </h1>
          <p className="mt-2 text-sm text-slate-300 sm:text-base">
            Browse concerts, conferences, sports, and theatre shows. Book your seats instantly with
            real-time availability.
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="w-full shrink-0 lg:w-72 xl:w-80">
          <EventFilters
            values={filters}
            validationError={filterError}
            onChange={handleFilterChange}
            onReset={handleResetFilters}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-5">
          <EventSearchBar
            value={filters.search}
            onChange={(search) => handleFilterChange({ search })}
          />

          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : errorMessage ? (
            <ErrorState message={errorMessage} onRetry={() => void loadEvents()} />
          ) : events.length === 0 ? (
            <EmptyState
              icon={<CalendarX className="h-6 w-6" />}
              title="No upcoming events found"
              description="Try adjusting your search or filter criteria, or check back soon for newly added events."
              action={
                filters.search.trim() !== '' ||
                filters.category !== '' ||
                filters.startDate !== '' ||
                filters.endDate !== '' ||
                filters.priceRanges.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    Clear All Filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} onBook={setSelectedEvent} />
                ))}
              </div>

              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                onPageChange={setPage}
                disabled={isLoading}
              />
            </>
          )}
        </div>
      </div>

      <BookTicketsModal
        key={selectedEvent?.id ?? 'none'}
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={handleBookingSuccess}
      />
    </div>
  );
}
