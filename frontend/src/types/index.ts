export const UserRole = {
  USER: 'USER',
  ADMIN: 'ADMIN',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const EventCategory = {
  CONCERT: 'CONCERT',
  CONFERENCE: 'CONFERENCE',
  SPORTS: 'SPORTS',
  THEATRE: 'THEATRE',
  WORKSHOP: 'WORKSHOP',
  FESTIVAL: 'FESTIVAL',
  OTHER: 'OTHER',
} as const;

export type EventCategory = (typeof EventCategory)[keyof typeof EventCategory];

export const BookingStatus = {
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export interface MessageResponse {
  message: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  createdAt: string;
}

export interface UpdateProfileResponse {
  message: string;
  user: UserProfile;
}

export interface EventItem {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: string;
  end_date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface BookingEventSummary {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: string;
  end_date_time: string;
  ticket_price: number;
  is_deleted: boolean;
}

export interface BookingItem {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  event?: BookingEventSummary;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
}

export interface ResendOtpPayload {
  email: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  name: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface CreateEventPayload {
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: string;
  end_date_time: string;
  ticket_price: number;
  seats_available: number;
}

export interface UpdateEventPayload {
  name?: string;
  venue?: string;
  category?: EventCategory;
  start_date_time?: string;
  end_date_time?: string;
  ticket_price?: number;
}

export interface AddSeatsPayload {
  seats: number;
}

export interface SearchEventsParams {
  search?: string;
  event_code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export interface CreateBookingPayload {
  tickets: number;
}
