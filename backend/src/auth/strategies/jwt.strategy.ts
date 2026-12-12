import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectModel } from '@nestjs/sequelize';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  getValidatedAccessTokenConfig,
} from '@/auth/constants/auth-cookies.js';
import { AUTH_MESSAGES } from '@/auth/constants/auth.messages.js';
import type { AuthenticatedUser } from '@/common/interfaces/authenticated-user.interface.js';
import type { JwtPayload } from '@/common/interfaces/jwt-payload.interface.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User, UserRole } from '@/database/models/user.model.js';

function extractAccessTokenFromCookie(request: Request): string | null {
  const cookies: Record<string, unknown> | undefined = request.cookies;
  if (!cookies) {
    return null;
  }

  const token = cookies[ACCESS_TOKEN_COOKIE_NAME];
  return typeof token === 'string' && token.trim().length > 0 ? token : null;
}

function isUserRole(value: unknown): value is UserRole {
  return value === UserRole.USER || value === UserRole.ADMIN;
}

function isValidJwtPayload(payload: unknown): payload is JwtPayload {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const candidate = payload as Record<string, unknown>;
  return (
    typeof candidate.sub === 'string' &&
    candidate.sub.trim().length > 0 &&
    isUserRole(candidate.role) &&
    typeof candidate.sid === 'string' &&
    candidate.sid.trim().length > 0
  );
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(UserSession)
    private readonly userSessionModel: typeof UserSession,
  ) {
    const { secret } = getValidatedAccessTokenConfig(configService);

    super({
      jwtFromRequest: extractAccessTokenFromCookie,
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: unknown): Promise<AuthenticatedUser> {
    if (!isValidJwtPayload(payload)) {
      throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    const session = await this.userSessionModel.findOne({
      where: {
        id: payload.sid,
        user_id: payload.sub,
        revoked_at: null,
      },
    });

    if (!session || session.expires_at.getTime() <= Date.now()) {
      throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    const user = await this.userModel.findOne({
      where: {
        id: payload.sub,
      },
    });

    if (!user || !user.is_email_verified) {
      throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    return {
      id: user.id,
      role: user.role,
      sessionId: session.id,
    };
  }
}
