import type { UserRole } from '@/database/models/user.model.js';

export interface JwtPayload {
  sub: string;
  role: UserRole;
  sid: string;
  iat?: number;
  exp?: number;
}
