import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AUTH_MESSAGES } from '@/auth/constants/auth.messages.js';
import type { AuthenticatedUser } from '@/common/interfaces/authenticated-user.interface.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  override handleRequest<TUser = AuthenticatedUser>(
    err: unknown,
    user: TUser | false,
  ): TUser {
    if (err || !user) {
      throw err instanceof Error ? err : new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    return user;
  }
}
