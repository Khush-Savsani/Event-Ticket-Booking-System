import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import {
  getValidatedAccessTokenConfig,
  getValidatedRefreshTokenTtlMs,
} from '@/auth/constants/auth-cookies.js';
import { AUTH_MESSAGES } from '@/auth/constants/auth.messages.js';
import { ForgotPasswordDto } from '@/auth/dto/forgot-password.dto.js';
import { LoginDto } from '@/auth/dto/login.dto.js';
import { RegisterDto } from '@/auth/dto/register.dto.js';
import { ResendOtpDto } from '@/auth/dto/resend-otp.dto.js';
import { ResetPasswordDto } from '@/auth/dto/reset-password.dto.js';
import { VerifyOtpDto } from '@/auth/dto/verify-otp.dto.js';
import type { JwtPayload } from '@/common/interfaces/jwt-payload.interface.js';
import { hashWithArgon2id, verifyArgon2Hash } from '@/common/security/password-hash.util.js';
import { Otp, OtpPurpose } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User, UserRole } from '@/database/models/user.model.js';
import { EmailService } from '@/email/email.service.js';

const OTP_EXPIRY_SECONDS = 59;

export interface MessageResponse {
  message: string;
}

export interface LoginTokensResult {
  accessToken: string;
  refreshToken: string;
  accessMaxAgeMs: number;
  refreshMaxAgeMs: number;
  isProduction: boolean;
}

export interface LogoutResult {
  isProduction: boolean;
}

interface PendingOtpDispatch {
  otpId: string;
  email: string;
  name: string;
  otpCode: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Otp)
    private readonly otpModel: typeof Otp,
    @InjectModel(UserSession)
    private readonly userSessionModel: typeof UserSession,
    private readonly sequelize: Sequelize,
    private readonly emailService: EmailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<MessageResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingUser = await this.userModel.findOne({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      if (!existingUser.is_email_verified) {
        const dispatch = await this.issuePendingRegistrationOtpIfEligible(
          existingUser.id,
        );
        if (dispatch) {
          await this.deliverRegistrationOtpEmail(
            dispatch.email,
            dispatch.name,
            dispatch.otpCode,
          );
        }
      }

      return { message: AUTH_MESSAGES.REGISTER_GENERIC };
    }

    const passwordHash = await hashWithArgon2id(dto.password);
    const otpCode = this.generateSixDigitOtp();
    const otpHash = await hashWithArgon2id(otpCode);
    const expiresAt = this.createOtpExpiry();

    let createdUser: User;

    try {
      createdUser = await this.sequelize.transaction(async (transaction) => {
        const user = await this.userModel.create(
          {
            name: dto.name,
            email: normalizedEmail,
            password_hash: passwordHash,
            role: UserRole.USER,
            is_email_verified: false,
          },
          { transaction },
        );

        await this.otpModel.create(
          {
            user_id: user.id,
            code_hash: otpHash,
            purpose: OtpPurpose.REGISTER,
            expires_at: expiresAt,
            consumed_at: null,
          },
          { transaction },
        );

        return user;
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        return { message: AUTH_MESSAGES.REGISTER_GENERIC };
      }
      throw error;
    }

    await this.deliverRegistrationOtpEmail(
      createdUser.email,
      createdUser.name,
      otpCode,
    );

    return { message: AUTH_MESSAGES.REGISTER_GENERIC };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<MessageResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    await this.sequelize.transaction(async (transaction) => {
      const user = await this.userModel.findOne({
        where: { email: normalizedEmail },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!user || user.is_email_verified) {
        throw new BadRequestException(AUTH_MESSAGES.VERIFY_OTP_INVALID);
      }

      const activeOtp = await this.otpModel.findOne({
        where: {
          user_id: user.id,
          purpose: OtpPurpose.REGISTER,
          consumed_at: null,
        },
        order: [['created_at', 'DESC']],
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!activeOtp || activeOtp.expires_at.getTime() <= Date.now()) {
        throw new BadRequestException(AUTH_MESSAGES.VERIFY_OTP_INVALID);
      }

      const isOtpValid = await verifyArgon2Hash(activeOtp.code_hash, dto.otp);
      if (!isOtpValid) {
        throw new BadRequestException(AUTH_MESSAGES.VERIFY_OTP_INVALID);
      }

      await activeOtp.update({ consumed_at: new Date() }, { transaction });
      await user.update({ is_email_verified: true }, { transaction });
    });

    return { message: AUTH_MESSAGES.EMAIL_VERIFIED_SUCCESS };
  }

  async resendOtp(dto: ResendOtpDto): Promise<MessageResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({
      where: { email: normalizedEmail },
    });

    if (user && !user.is_email_verified) {
      const dispatch = await this.issuePendingRegistrationOtpIfEligible(
        user.id,
      );
      if (dispatch) {
        await this.deliverRegistrationOtpEmail(
          dispatch.email,
          dispatch.name,
          dispatch.otpCode,
        );
      }
    }

    return { message: AUTH_MESSAGES.RESEND_OTP_GENERIC };
  }

  async login(dto: LoginDto): Promise<LoginTokensResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({
      where: { email: normalizedEmail },
    });

    if (!user || !user.is_email_verified) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    const isPasswordValid = await verifyArgon2Hash(
      user.password_hash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    const { maxAgeMs: accessMaxAgeMs } = getValidatedAccessTokenConfig(
      this.configService,
    );
    const refreshMaxAgeMs = getValidatedRefreshTokenTtlMs(this.configService);
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    const sessionId = randomUUID();
    const refreshToken = this.generateOpaqueRefreshToken();
    const refreshTokenHash = this.hashRefreshToken(refreshToken);

    const accessToken = await this.sequelize.transaction(
      async (transaction) => {
        const lockedUser = await this.userModel.findOne({
          where: { id: user.id },
          lock: transaction.LOCK.UPDATE,
          transaction,
        });

        if (!lockedUser || !lockedUser.is_email_verified) {
          throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
        }

        const now = new Date();
        const refreshExpiresAt = new Date(now.getTime() + refreshMaxAgeMs);

        await this.userSessionModel.update(
          { revoked_at: now },
          {
            where: {
              user_id: lockedUser.id,
              revoked_at: null,
            },
            transaction,
          },
        );

        await this.userSessionModel.create(
          {
            id: sessionId,
            user_id: lockedUser.id,
            refresh_token_hash: refreshTokenHash,
            expires_at: refreshExpiresAt,
            revoked_at: null,
          },
          { transaction },
        );

        return this.signAccessToken(lockedUser, sessionId);
      },
    );

    return {
      accessToken,
      refreshToken,
      accessMaxAgeMs,
      refreshMaxAgeMs,
      isProduction,
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
  ): Promise<LoginTokensResult> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const existingSession = await this.userSessionModel.findOne({
      where: { refresh_token_hash: tokenHash },
    });

    if (!existingSession) {
      throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
    }

    const { maxAgeMs: accessMaxAgeMs } = getValidatedAccessTokenConfig(
      this.configService,
    );
    const refreshMaxAgeMs = getValidatedRefreshTokenTtlMs(this.configService);
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    const newRefreshToken = this.generateOpaqueRefreshToken();
    const newRefreshTokenHash = this.hashRefreshToken(newRefreshToken);

    const accessToken = await this.sequelize.transaction(
      async (transaction) => {
        const lockedSession = await this.userSessionModel.findOne({
          where: { id: existingSession.id },
          lock: transaction.LOCK.UPDATE,
          transaction,
        });

        const now = new Date();
        if (
          !lockedSession ||
          lockedSession.revoked_at !== null ||
          lockedSession.expires_at.getTime() <= now.getTime() ||
          lockedSession.refresh_token_hash !== tokenHash
        ) {
          throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
        }

        const lockedUser = await this.userModel.findOne({
          where: { id: lockedSession.user_id },
          lock: transaction.LOCK.UPDATE,
          transaction,
        });

        if (!lockedUser || !lockedUser.is_email_verified) {
          throw new UnauthorizedException(AUTH_MESSAGES.UNAUTHORIZED);
        }

        await lockedSession.update(
          {
            refresh_token_hash: newRefreshTokenHash,
            expires_at: new Date(now.getTime() + refreshMaxAgeMs),
          },
          { transaction },
        );

        return this.signAccessToken(lockedUser, lockedSession.id);
      },
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      accessMaxAgeMs,
      refreshMaxAgeMs,
      isProduction,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<LogoutResult> {
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      return { isProduction };
    }

    const tokenHash = this.hashRefreshToken(rawRefreshToken);

    await this.sequelize.transaction(async (transaction) => {
      const activeSession = await this.userSessionModel.findOne({
        where: {
          refresh_token_hash: tokenHash,
          revoked_at: null,
        },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (activeSession) {
        await activeSession.update({ revoked_at: new Date() }, { transaction });
      }
    });

    return { isProduction };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<MessageResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({
      where: { email: normalizedEmail },
    });

    if (user && user.is_email_verified) {
      const dispatch = await this.issueOtpByPurposeIfEligible(
        user.id,
        OtpPurpose.PASSWORD_RESET,
      );
      if (dispatch) {
        await this.deliverPasswordResetOtpEmail(
          dispatch.otpId,
          dispatch.email,
          dispatch.name,
          dispatch.otpCode,
        );
      }
    }

    return { message: AUTH_MESSAGES.FORGOT_PASSWORD_GENERIC };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<MessageResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    await this.sequelize.transaction(async (transaction) => {
      const user = await this.userModel.findOne({
        where: { email: normalizedEmail },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!user || !user.is_email_verified) {
        throw new BadRequestException(AUTH_MESSAGES.RESET_PASSWORD_OTP_INVALID);
      }

      const activeOtp = await this.otpModel.findOne({
        where: {
          user_id: user.id,
          purpose: OtpPurpose.PASSWORD_RESET,
          consumed_at: null,
        },
        order: [['created_at', 'DESC']],
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      const now = new Date();
      if (!activeOtp || activeOtp.expires_at.getTime() <= now.getTime()) {
        throw new BadRequestException(AUTH_MESSAGES.RESET_PASSWORD_OTP_INVALID);
      }

      const isOtpValid = await verifyArgon2Hash(activeOtp.code_hash, dto.otp);
      if (!isOtpValid) {
        throw new BadRequestException(AUTH_MESSAGES.RESET_PASSWORD_OTP_INVALID);
      }

      const newPasswordHash = await hashWithArgon2id(dto.newPassword);

      await user.update({ password_hash: newPasswordHash }, { transaction });
      await activeOtp.update({ consumed_at: now }, { transaction });
      await this.userSessionModel.update(
        { revoked_at: now },
        {
          where: {
            user_id: user.id,
            revoked_at: null,
          },
          transaction,
        },
      );
    });

    return { message: AUTH_MESSAGES.RESET_PASSWORD_SUCCESS };
  }

  private generateOpaqueRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private hashRefreshToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private signAccessToken(user: User, sessionId: string): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      sid: sessionId,
    };

    return this.jwtService.signAsync(payload);
  }

  private async issuePendingRegistrationOtpIfEligible(
    userId: string,
  ): Promise<PendingOtpDispatch | null> {
    return this.issueOtpByPurposeIfEligible(userId, OtpPurpose.REGISTER);
  }

  private async issueOtpByPurposeIfEligible(
    userId: string,
    purpose: OtpPurpose,
  ): Promise<PendingOtpDispatch | null> {
    return this.sequelize.transaction(async (transaction) => {
      const lockedUser = await this.userModel.findOne({
        where: { id: userId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!lockedUser) {
        return null;
      }

      if (purpose === OtpPurpose.REGISTER && lockedUser.is_email_verified) {
        return null;
      }

      if (purpose === OtpPurpose.PASSWORD_RESET && !lockedUser.is_email_verified) {
        return null;
      }

      const latestActiveOtp = await this.otpModel.findOne({
        where: {
          user_id: lockedUser.id,
          purpose,
          consumed_at: null,
        },
        order: [['created_at', 'DESC']],
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      const now = new Date();
      if (
        latestActiveOtp &&
        latestActiveOtp.expires_at.getTime() > now.getTime()
      ) {
        return null;
      }

      const otpCode = this.generateSixDigitOtp();
      const otpHash = await hashWithArgon2id(otpCode);

      await this.otpModel.update(
        { consumed_at: now },
        {
          where: {
            user_id: lockedUser.id,
            purpose,
            consumed_at: null,
          },
          transaction,
        },
      );

      const createdOtp = await this.otpModel.create(
        {
          user_id: lockedUser.id,
          code_hash: otpHash,
          purpose,
          expires_at: new Date(now.getTime() + OTP_EXPIRY_SECONDS * 1000),
          consumed_at: null,
        },
        { transaction },
      );

      return {
        otpId: createdOtp.id,
        email: lockedUser.email,
        name: lockedUser.name,
        otpCode,
      };
    });
  }

  private async deliverPasswordResetOtpEmail(
    otpId: string,
    email: string,
    name: string,
    otpCode: string,
  ): Promise<void> {
    try {
      await this.emailService.sendEmail({
        to: email,
        subject: 'Password reset verification code',
        text: `Hi ${name},\n\nYour password reset OTP is: ${otpCode}\nThis code expires in ${OTP_EXPIRY_SECONDS} seconds.\n`,
        html: `<p>Hi ${name},</p><p>Your password reset OTP is: <strong>${otpCode}</strong></p><p>This code expires in ${OTP_EXPIRY_SECONDS} seconds.</p>`,
      });
    } catch (error) {
      await this.otpModel.update(
        { consumed_at: new Date() },
        { where: { id: otpId, consumed_at: null } },
      );
      const reason =
        error instanceof Error ? error.message : 'Unknown email delivery error';
      this.logger.error(`Password reset email delivery failed: ${reason}`);
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.PASSWORD_RESET_EMAIL_DELIVERY_FAILED,
      );
    }
  }

  private async deliverRegistrationOtpEmail(
    email: string,
    name: string,
    otpCode: string,
  ): Promise<void> {
    try {
      await this.emailService.sendEmail({
        to: email,
        subject: 'Verify your email address',
        text: `Hi ${name},\n\nYour verification OTP is: ${otpCode}\nThis code expires in ${OTP_EXPIRY_SECONDS} seconds.\n`,
        html: `<p>Hi ${name},</p><p>Your verification OTP is: <strong>${otpCode}</strong></p><p>This code expires in ${OTP_EXPIRY_SECONDS} seconds.</p>`,
      });
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Unknown email delivery error';
      this.logger.error(`OTP email delivery failed: ${reason}`);
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.OTP_EMAIL_DELIVERY_FAILED,
      );
    }
  }

  private generateSixDigitOtp(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  private createOtpExpiry(): Date {
    return new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);
  }
}
