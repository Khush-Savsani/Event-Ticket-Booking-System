import type { UserRole } from '@/database/models/user.model.js';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  sessionId: string;
}
