import { TicketCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CardGridSkeleton,
  ConfirmationModal,
  EmptyState,
  ErrorState,
  Pagination,
} from '../../components';
import { BookingCard } from '../../features/bookings';
import { useToast } from '../../hooks';
import { ApiClientError, bookingsService } from '../../services';
import type { BookingItem, PaginationMeta } from '../../types';

const PAGE_LIMIT = 6;

export function MyBookingsPage() {
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const response = await bookingsService.getMyBookings(page, PAGE_LIMIT);
      setBookings(response.data);
      setMeta(response.meta);
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Failed to load your bookings. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel() {
    if (!bookingToCancel || isCancelling) {
      return;
    }

    setIsCancelling(true);
    try {
      const response = await bookingsService.cancelBooking(bookingToCancel.id);
      showToast(response.message, 'success');
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingToCancel.id ? response.booking : item)),
      );
      setBookingToCancel(null);
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to cancel this booking.';
      showToast(msg, 'error');
    } finally {
      setIsCancelling(false);
    }
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-600">
          View your ticket history and manage upcoming reservations.
        </p>
      </div>

      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : errorMessage ? (
        <ErrorState message={errorMessage} onRetry={() => void loadBookings()} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<TicketCheck className="h-6 w-6" />}
          title="No bookings yet"
          description="You haven't booked any event tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/"
              className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Browse Events
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onRequestCancel={setBookingToCancel}
              />
            ))}
          </div>

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        </>
      )}

      <ConfirmationModal
        isOpen={Boolean(bookingToCancel)}
        title="Cancel Booking?"
        message={
          bookingToCancel
            ? `Are you sure you want to cancel your booking for "${bookingToCancel.event?.name ?? 'this event'}" (${bookingToCancel.tickets} ${bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        isLoading={isCancelling}
        variant="danger"
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => {
          if (!isCancelling) {
            setBookingToCancel(null);
          }
        }}
      />
    </div>
  );
}
