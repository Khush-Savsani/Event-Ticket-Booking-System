import { apiClient } from './api-client';
import type {
  AddSeatsPayload,
  CreateEventPayload,
  EventItem,
  MessageResponse,
  PaginatedResponse,
  SearchEventsParams,
  UpdateEventPayload,
} from '../types';

export interface EventActionResponse {
  message: string;
  event: EventItem;
}

export const eventsService = {
  async getUpcomingEvents(page = 1, limit = 12): Promise<PaginatedResponse<EventItem>> {
    const { data } = await apiClient.get<PaginatedResponse<EventItem>>('/events', {
      params: { page, limit },
    });
    return data;
  },

  async searchEvents(params: SearchEventsParams): Promise<PaginatedResponse<EventItem>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
    );
    const { data } = await apiClient.get<PaginatedResponse<EventItem>>('/events/search', {
      params: cleanParams,
    });
    return data;
  },

  async createEvent(payload: CreateEventPayload): Promise<EventActionResponse> {
    const { data } = await apiClient.post<EventActionResponse>('/events', payload);
    return data;
  },

  async updateEvent(id: string, payload: UpdateEventPayload): Promise<EventActionResponse> {
    const { data } = await apiClient.put<EventActionResponse>(`/events/${id}`, payload);
    return data;
  },

  async deleteEvent(id: string): Promise<MessageResponse> {
    const { data } = await apiClient.delete<MessageResponse>(`/events/${id}`);
    return data;
  },

  async addSeats(id: string, payload: AddSeatsPayload): Promise<EventActionResponse> {
    const { data } = await apiClient.post<EventActionResponse>(`/events/${id}/add-seats`, payload);
    return data;
  },
};
