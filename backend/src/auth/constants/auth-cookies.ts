import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

export const ACCESS_TOKEN_COOKIE_NAME = 'access_token';
export const REFRESH_TOKEN_COOKIE_NAME = 'refresh_token';

const DEFAULT_ACCESS_DURATION = '15m';
const DEFAULT_REFRESH_DURATION = '7d';

const DURATION_UNITS_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export interface ValidatedAccessTokenConfig {
  secret: string;
  expiresInSeconds: number;
  maxAgeMs: number;
}

export function parseStrictDurationToMs(
  raw: string | undefined,
  defaultDuration: string,
  envVarName: string,
): number {
  const value = (raw ?? defaultDuration).trim();
  const match = /^(\d+)\s*([smhd])$/i.exec(value);

  if (!match) {
    throw new Error(
      `Invalid ${envVarName} duration "${value}". Expected a positive integer followed by s, m, h, or d (e.g., 15m, 7d).`,
    );
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier = DURATION_UNITS_MS[unit];

  if (!Number.isFinite(amount) || amount <= 0 || !multiplier) {
    throw new Error(`Invalid ${envVarName} duration "${value}". Duration must be greater than 0.`);
  }

  return amount * multiplier;
}

export function getValidatedAccessTokenConfig(
  configService: ConfigService,
): ValidatedAccessTokenConfig {
  const secret = configService.get<string>('JWT_ACCESS_SECRET')?.trim();
  if (!secret) {
    throw new Error('JWT_ACCESS_SECRET must be configured and non-empty.');
  }

  const rawExpiresIn = configService.get<string>('JWT_ACCESS_EXPIRES_IN');
  const maxAgeMs = parseStrictDurationToMs(
    rawExpiresIn,
    DEFAULT_ACCESS_DURATION,
    'JWT_ACCESS_EXPIRES_IN',
  );
  const expiresInSeconds = Math.floor(maxAgeMs / 1000);

  return {
    secret,
    expiresInSeconds,
    maxAgeMs: expiresInSeconds * 1000,
  };
}

export function getValidatedRefreshTokenTtlMs(configService: ConfigService): number {
  const sessionTtl = configService.get<string>('SESSION_REFRESH_TTL');
  if (sessionTtl !== undefined) {
    return parseStrictDurationToMs(sessionTtl, DEFAULT_REFRESH_DURATION, 'SESSION_REFRESH_TTL');
  }

  const refreshTtl = configService.get<string>('REFRESH_TOKEN_TTL');
  if (refreshTtl !== undefined) {
    return parseStrictDurationToMs(refreshTtl, DEFAULT_REFRESH_DURATION, 'REFRESH_TOKEN_TTL');
  }

  const legacyJwtRefresh = configService.get<string>('JWT_REFRESH_EXPIRES_IN');
  return parseStrictDurationToMs(
    legacyJwtRefresh,
    DEFAULT_REFRESH_DURATION,
    'SESSION_REFRESH_TTL',
  );
}

export function buildAccessCookieOptions(maxAgeMs: number, isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function buildRefreshCookieOptions(maxAgeMs: number, isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: maxAgeMs,
  };
}

export function buildClearAccessCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  };
}

export function buildClearRefreshCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/api/auth',
  };
}
