import { BookingStatus, type BookingItem } from '../types/index.ts';

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeAmPm(formatted: string): string {
  return formatted.replace(/\b(am|pm)\b/gi, (match) => match.toUpperCase());
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toValidDate(value);
  if (!date) {
    return '—';
  }

  const formatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return normalizeAmPm(formatted);
}

export function formatTimeOnly(value: string | Date | null | undefined): string {
  const date = toValidDate(value);
  if (!date) {
    return '—';
  }

  const formatted = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return normalizeAmPm(formatted);
}

export function formatEventDateRange(
  startValue: string | Date | null | undefined,
  endValue: string | Date | null | undefined,
): string {
  const start = toValidDate(startValue);
  const end = toValidDate(endValue);

  if (!start) {
    return '—';
  }

  if (!end) {
    return formatDateTime(start);
  }

  const sameLocalDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameLocalDay) {
    return `${formatDateTime(start)} – ${formatTimeOnly(end)}`;
  }

  return `${formatDateTime(start)} – ${formatDateTime(end)}`;
}

export function formatInr(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') {
    return '₹0';
  }

  const numeric = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    return '₹0';
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function hasEventStarted(
  startDateTime: string | Date | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  const start = toValidDate(startDateTime);
  if (!start) {
    return false;
  }

  return start.getTime() <= nowMs;
}

export function canCancelBooking(booking: BookingItem, nowMs: number = Date.now()): boolean {
  if (booking.status !== BookingStatus.CONFIRMED) {
    return false;
  }

  if (!booking.event || booking.event.is_deleted) {
    return false;
  }

  return !hasEventStarted(booking.event.start_date_time, nowMs);
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function toDateTimeLocalInputValue(value: string | Date | null | undefined): string {
  const date = toValidDate(value);
  if (!date) {
    return '';
  }

  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}T${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`;
}

export function fromDateTimeLocalInputValue(localValue: string): string {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return '';
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}
