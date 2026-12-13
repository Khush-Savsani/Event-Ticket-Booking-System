import { apiClient } from './api-client';
import type {
  BookingItem,
  CreateBookingPayload,
  PaginatedResponse,
} from '../types';

export interface BookingActionResponse {
  message: string;
  booking: BookingItem;
}

export const bookingsService = {
  async bookTickets(eventId: string, payload: CreateBookingPayload): Promise<BookingActionResponse> {
    const { data } = await apiClient.post<BookingActionResponse>(
      `/events/${eventId}/book`,
      payload,
    );
    return data;
  },

  async getMyBookings(page = 1, limit = 12): Promise<PaginatedResponse<BookingItem>> {
    const { data } = await apiClient.get<PaginatedResponse<BookingItem>>('/bookings/me', {
      params: { page, limit },
    });
    return data;
  },

  async cancelBooking(bookingId: string): Promise<BookingActionResponse> {
    const { data } = await apiClient.post<BookingActionResponse>(`/bookings/${bookingId}/cancel`);
    return data;
  },
};
