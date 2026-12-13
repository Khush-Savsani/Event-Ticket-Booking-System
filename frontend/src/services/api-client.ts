import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  statusCode?: number;
  message?: string | string[];
  error?: string;
  errors?: ApiFieldError[];
}

export class ApiClientError extends Error {
  readonly statusCode: number | null;
  readonly errors?: ApiFieldError[];
  readonly isNetworkError: boolean;

  constructor(
    message: string,
    statusCode: number | null,
    isNetworkError: boolean,
    errors?: ApiFieldError[],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.isNetworkError = isNetworkError;
    this.errors = errors;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const AUTH_NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/verify-otp',
  '/auth/resend-otp',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

function getApiBaseUrl(): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!baseUrl) {
    throw new Error('VITE_API_BASE_URL is not configured in the frontend environment.');
  }

  return baseUrl;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFieldErrors(value: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const parsed: ApiFieldError[] = [];
  for (const item of value) {
    if (
      isRecord(item) &&
      typeof item.field === 'string' &&
      typeof item.message === 'string'
    ) {
      parsed.push({ field: item.field, message: item.message });
    }
  }

  return parsed.length > 0 ? parsed : undefined;
}

function extractBackendMessage(data: unknown, statusCode: number): string {
  if (isRecord(data)) {
    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return data.message;
    }

    if (Array.isArray(data.message)) {
      const messages = data.message.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      );
      if (messages.length > 0) {
        return messages.join(', ');
      }
    }
  }

  if (statusCode >= 500) {
    return 'An unexpected server error occurred. Please try again later.';
  }

  return 'Request failed. Please check your input and try again.';
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosError: AxiosError<unknown> = error;

    if (!axiosError.response) {
      const message =
        axiosError.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to connect to the server. Please check your network and try again.';
      return new ApiClientError(message, null, true);
    }

    const { status, data } = axiosError.response;
    const fieldErrors = isRecord(data) ? parseFieldErrors(data.errors) : undefined;
    const message = extractBackendMessage(data, status);

    return new ApiClientError(message, status, false, fieldErrors);
  }

  if (error instanceof Error) {
    return new ApiClientError(error.message, null, false);
  }

  return new ApiClientError('An unexpected error occurred.', null, false);
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 15_000,
});

let refreshPromise: Promise<void> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

function shouldAttemptRefresh(config: RetryableRequestConfig | undefined): boolean {
  if (!config || config._retry) {
    return false;
  }

  const url = config.url ?? '';
  return !AUTH_NO_REFRESH_PATHS.some((path) => url.includes(path));
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const originalConfig = error.config as RetryableRequestConfig | undefined;

      if (originalConfig && shouldAttemptRefresh(originalConfig)) {
        originalConfig._retry = true;

        try {
          if (!refreshPromise) {
            refreshPromise = apiClient
              .post('/auth/refresh')
              .then(() => undefined)
              .finally(() => {
                refreshPromise = null;
              });
          }

          await refreshPromise;
          return apiClient(originalConfig);
        } catch (refreshError) {
          onUnauthorizedCallback?.();
          return Promise.reject(normalizeApiError(refreshError));
        }
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);
