import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { Sequelize } from 'sequelize-typescript';
import { AuthService } from '@/auth/auth.service.js';
import { AUTH_MESSAGES } from '@/auth/constants/auth.messages.js';
import { Otp, OtpPurpose } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User, UserRole } from '@/database/models/user.model.js';
import { EmailService } from '@/email/email.service.js';

vi.mock('argon2', () => ({
  argon2id: 2,
  hash: vi.fn(),
  verify: vi.fn(),
}));

describe('AuthService', () => {
  let authService: AuthService;

  const mockTransaction = {
    LOCK: { UPDATE: 'UPDATE' },
  };

  const mockUserModel = {
    findOne: vi.fn(),
    create: vi.fn(),
  };

  const mockOtpModel = {
    findOne: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };

  const mockUserSessionModel = {
    findOne: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  };

  const mockSequelize = {
    transaction: vi.fn(
      async (callback: (transaction: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  };

  const mockEmailService = {
    sendEmail: vi.fn(),
  };

  const mockJwtService = {
    signAsync: vi.fn(),
  };

  const mockConfigService = {
    get: vi.fn(),
  };

  const validRegistrationDetails = {
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    password: 'StrongPassword123!',
  };

  const hashedPassword = '$argon2id$v=19$m=65536,t=3,p=4$mockedsalt$mockedhash';

  beforeEach(async () => {
    vi.clearAllMocks();

    vi.mocked(argon2.hash).mockResolvedValue(hashedPassword);
    vi.mocked(argon2.verify).mockResolvedValue(true);
    mockUserModel.findOne.mockResolvedValue(null);
    mockUserModel.create.mockImplementation(async (data: Record<string, unknown>) => ({
      id: 'user-uuid-1',
      ...data,
    }));
    mockOtpModel.findOne.mockResolvedValue(null);
    mockOtpModel.create.mockResolvedValue({ id: 'otp-uuid-1' });
    mockOtpModel.update.mockResolvedValue([0]);
    mockUserSessionModel.update.mockResolvedValue([0]);
    mockEmailService.sendEmail.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getModelToken(User), useValue: mockUserModel },
        { provide: getModelToken(Otp), useValue: mockOtpModel },
        { provide: getModelToken(UserSession), useValue: mockUserSessionModel },
        { provide: Sequelize, useValue: mockSequelize },
        { provide: EmailService, useValue: mockEmailService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('should create a new user with is_email_verified set to false when valid registration details are provided', async () => {
      const response = await authService.register(validRegistrationDetails);

      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: validRegistrationDetails.name,
          email: validRegistrationDetails.email,
          is_email_verified: false,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(response).toEqual({
        message: AUTH_MESSAGES.REGISTER_GENERIC,
      });
    });

    it('should store the password as an Argon2id hash and never as plain text', async () => {
      const response = (await authService.register(validRegistrationDetails)) as Record<
        string,
        unknown
      >;

      expect(argon2.hash).toHaveBeenCalledWith(
        validRegistrationDetails.password,
        expect.objectContaining({
          type: argon2.argon2id,
        }),
      );
      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          password_hash: hashedPassword,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(mockUserModel.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          password_hash: validRegistrationDetails.password,
        }),
        expect.anything(),
      );
      expect(response).not.toHaveProperty('password');
      expect(response).not.toHaveProperty('password_hash');
    });

    it('should return generic response without creating a duplicate account for already verified emails', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'existing-user-id',
        name: 'Existing User',
        email: validRegistrationDetails.email,
        is_email_verified: true,
      });

      const response = await authService.register(validRegistrationDetails);

      expect(response).toEqual({
        message: AUTH_MESSAGES.REGISTER_GENERIC,
      });
      expect(mockUserModel.create).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('should normalize email addresses to lowercase', async () => {
      const mixedCaseDetails = {
        ...validRegistrationDetails,
        email: 'Jane.Doe@EXAMPLE.COM',
      };

      await authService.register(mixedCaseDetails);

      expect(mockUserModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            email: 'jane.doe@example.com',
          }),
        }),
      );
      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'jane.doe@example.com',
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
    });

    it('should assign the default USER role to new users', async () => {
      await authService.register(validRegistrationDetails);

      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          role: UserRole.USER,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
    });

    it('should create a registration OTP record and not expose user or session details in response', async () => {
      const response = (await authService.register(validRegistrationDetails)) as Record<
        string,
        unknown
      >;

      expect(mockOtpModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-uuid-1',
          purpose: OtpPurpose.REGISTER,
          consumed_at: null,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(response).toEqual({ message: AUTH_MESSAGES.REGISTER_GENERIC });
      expect(response).not.toHaveProperty('session');
      expect(response).not.toHaveProperty('sessionId');
    });

    it('should not generate authentication tokens during registration', async () => {
      const response = (await authService.register(validRegistrationDetails)) as Record<
        string,
        unknown
      >;

      expect(response).not.toHaveProperty('token');
      expect(response).not.toHaveProperty('accessToken');
      expect(response).not.toHaveProperty('access_token');
      expect(response).not.toHaveProperty('refreshToken');
      expect(response).not.toHaveProperty('refresh_token');
    });
  });

  describe('forgotPassword', () => {
    it('should issue a hashed PASSWORD_RESET OTP and send email for an eligible verified user without touching REGISTER OTPs', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        is_email_verified: true,
      });

      const response = await authService.forgotPassword({ email: 'jane.doe@example.com' });

      expect(response).toEqual({ message: AUTH_MESSAGES.FORGOT_PASSWORD_GENERIC });
      expect(mockOtpModel.update).toHaveBeenCalledWith(
        expect.objectContaining({ consumed_at: expect.any(Date) }),
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: 'user-uuid-1',
            purpose: OtpPurpose.PASSWORD_RESET,
            consumed_at: null,
          }),
        }),
      );
      expect(mockOtpModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-uuid-1',
          code_hash: hashedPassword,
          purpose: OtpPurpose.PASSWORD_RESET,
          consumed_at: null,
        }),
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
    });

    it('should return the same generic response for unknown email addresses', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      const response = await authService.forgotPassword({ email: 'unknown@example.com' });

      expect(response).toEqual({ message: AUTH_MESSAGES.FORGOT_PASSWORD_GENERIC });
      expect(mockOtpModel.create).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('should return the same generic response for unverified accounts without issuing a reset OTP', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-2',
        email: 'pending@example.com',
        is_email_verified: false,
      });

      const response = await authService.forgotPassword({ email: 'pending@example.com' });

      expect(response).toEqual({ message: AUTH_MESSAGES.FORGOT_PASSWORD_GENERIC });
      expect(mockOtpModel.create).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('should invalidate the newly created OTP when email delivery fails so the user can retry', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        is_email_verified: true,
      });
      mockOtpModel.create.mockResolvedValue({ id: 'reset-otp-id' });
      mockEmailService.sendEmail.mockRejectedValue(new Error('SMTP connection failed'));

      await expect(
        authService.forgotPassword({ email: 'jane.doe@example.com' }),
      ).rejects.toThrow(ServiceUnavailableException);

      expect(mockOtpModel.update).toHaveBeenCalledWith(
        expect.objectContaining({ consumed_at: expect.any(Date) }),
        expect.objectContaining({
          where: { id: 'reset-otp-id', consumed_at: null },
        }),
      );
    });
  });

  describe('resetPassword', () => {
    it('should hash the new password, consume the PASSWORD_RESET OTP, and revoke active sessions', async () => {
      const mockUserUpdate = vi.fn().mockResolvedValue(undefined);
      const mockOtpUpdate = vi.fn().mockResolvedValue(undefined);

      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'jane.doe@example.com',
        is_email_verified: true,
        update: mockUserUpdate,
      });
      mockOtpModel.findOne.mockResolvedValue({
        id: 'reset-otp-1',
        code_hash: 'stored-otp-hash',
        purpose: OtpPurpose.PASSWORD_RESET,
        expires_at: new Date(Date.now() + 30_000),
        consumed_at: null,
        update: mockOtpUpdate,
      });

      const response = await authService.resetPassword({
        email: 'jane.doe@example.com',
        otp: '123456',
        newPassword: 'NewStrongPassword@123',
      });

      expect(response).toEqual({ message: AUTH_MESSAGES.RESET_PASSWORD_SUCCESS });
      expect(argon2.hash).toHaveBeenCalledWith('NewStrongPassword@123', {
        type: argon2.argon2id,
      });
      expect(mockUserUpdate).toHaveBeenCalledWith(
        { password_hash: hashedPassword },
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(mockOtpUpdate).toHaveBeenCalledWith(
        { consumed_at: expect.any(Date) },
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(mockUserSessionModel.update).toHaveBeenCalledWith(
        { revoked_at: expect.any(Date) },
        expect.objectContaining({
          where: { user_id: 'user-uuid-1', revoked_at: null },
          transaction: mockTransaction,
        }),
      );
    });

    it('should reject an incorrect OTP with a generic error', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'jane.doe@example.com',
        is_email_verified: true,
        update: vi.fn(),
      });
      mockOtpModel.findOne.mockResolvedValue({
        id: 'reset-otp-1',
        code_hash: 'stored-otp-hash',
        expires_at: new Date(Date.now() + 30_000),
        consumed_at: null,
        update: vi.fn(),
      });
      vi.mocked(argon2.verify).mockResolvedValue(false);

      await expect(
        authService.resetPassword({
          email: 'jane.doe@example.com',
          otp: '999999',
          newPassword: 'NewStrongPassword@123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject an expired OTP', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'jane.doe@example.com',
        is_email_verified: true,
        update: vi.fn(),
      });
      mockOtpModel.findOne.mockResolvedValue({
        id: 'reset-otp-1',
        code_hash: 'stored-otp-hash',
        expires_at: new Date(Date.now() - 1_000),
        consumed_at: null,
        update: vi.fn(),
      });

      await expect(
        authService.resetPassword({
          email: 'jane.doe@example.com',
          otp: '123456',
          newPassword: 'NewStrongPassword@123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when no unconsumed PASSWORD_RESET OTP exists (e.g. consumed or REGISTER-only OTP)', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'jane.doe@example.com',
        is_email_verified: true,
        update: vi.fn(),
      });
      mockOtpModel.findOne.mockResolvedValue(null);

      await expect(
        authService.resetPassword({
          email: 'jane.doe@example.com',
          otp: '123456',
          newPassword: 'NewStrongPassword@123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockOtpModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            purpose: OtpPurpose.PASSWORD_RESET,
            consumed_at: null,
          }),
        }),
      );
    });
  });
});
