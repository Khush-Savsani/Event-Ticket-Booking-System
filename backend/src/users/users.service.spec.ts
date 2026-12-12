import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { Sequelize } from 'sequelize-typescript';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User, UserRole } from '@/database/models/user.model.js';
import { USERS_MESSAGES } from '@/users/constants/users.messages.js';
import { changePasswordSchema } from '@/users/dto/change-password.dto.js';
import { updateProfileSchema } from '@/users/dto/update-profile.dto.js';
import { UsersService } from '@/users/users.service.js';

vi.mock('argon2', () => ({
  argon2id: 2,
  hash: vi.fn(),
  verify: vi.fn(),
}));

describe('UsersService & Profile/Password Validation', () => {
  let usersService: UsersService;

  const mockTransaction = {
    LOCK: { UPDATE: 'UPDATE' },
  };

  const mockUserModel = {
    findOne: vi.fn(),
  };

  const mockUserSessionModel = {
    update: vi.fn(),
  };

  const mockSequelize = {
    transaction: vi.fn(
      async (callback: (transaction: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  };

  const mockConfigService = {
    get: vi.fn(),
  };

  const baseUser = {
    id: 'user-uuid-1',
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    password_hash: '$argon2id$oldhash',
    role: UserRole.USER,
    is_email_verified: true,
    created_at: new Date('2026-12-01T10:00:00.000Z'),
    update: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockConfigService.get.mockReturnValue('development');
    vi.mocked(argon2.hash).mockResolvedValue('$argon2id$newhash');
    vi.mocked(argon2.verify).mockResolvedValue(true);
    baseUser.update.mockResolvedValue(undefined);
    mockUserModel.findOne.mockResolvedValue(baseUser);
    mockUserSessionModel.update.mockResolvedValue([1]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User), useValue: mockUserModel },
        { provide: getModelToken(UserSession), useValue: mockUserSessionModel },
        { provide: Sequelize, useValue: mockSequelize },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
  });

  describe('getProfile', () => {
    it('should return safe profile fields without password_hash or session secrets', async () => {
      const profile = await usersService.getProfile('user-uuid-1');

      expect(profile).toEqual({
        id: 'user-uuid-1',
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        role: UserRole.USER,
        isEmailVerified: true,
        createdAt: baseUser.created_at,
      });
      expect(profile).not.toHaveProperty('password_hash');
      expect(profile).not.toHaveProperty('password');
    });

    it('should throw NotFoundException when the authenticated user no longer exists', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      await expect(usersService.getProfile('missing-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateProfile', () => {
    it('should update only the authenticated user name', async () => {
      const result = await usersService.updateProfile('user-uuid-1', { name: 'Jane Smith' });

      expect(baseUser.update).toHaveBeenCalledWith({ name: 'Jane Smith' });
      expect(result.message).toBe(USERS_MESSAGES.PROFILE_UPDATED);
    });

    it('should reject empty or invalid names and restricted fields such as role or email', () => {
      const pipe = new ZodValidationPipe(updateProfileSchema);

      expect(() => pipe.transform({ name: '   ' })).toThrow(BadRequestException);
      expect(() => pipe.transform({ name: 'Jane   Smith' })).toThrow(BadRequestException);
      expect(() => pipe.transform({ name: 'Jane Smith', role: 'ADMIN' })).toThrow(
        BadRequestException,
      );
      expect(() => pipe.transform({ name: 'Jane Smith', email: 'other@example.com' })).toThrow(
        BadRequestException,
      );
      expect(pipe.transform({ name: '  Jane Smith  ' })).toEqual({ name: 'Jane Smith' });
    });
  });

  describe('changePassword', () => {
    it('should verify current password, hash new password with Argon2id, and revoke active sessions', async () => {
      const result = await usersService.changePassword('user-uuid-1', {
        currentPassword: 'OldPassword@123',
        newPassword: 'NewPassword@123',
      });

      expect(argon2.verify).toHaveBeenCalledWith('$argon2id$oldhash', 'OldPassword@123');
      expect(argon2.hash).toHaveBeenCalledWith('NewPassword@123', {
        type: argon2.argon2id,
      });
      expect(baseUser.update).toHaveBeenCalledWith(
        { password_hash: '$argon2id$newhash' },
        expect.objectContaining({ transaction: mockTransaction }),
      );
      expect(mockUserSessionModel.update).toHaveBeenCalledWith(
        { revoked_at: expect.any(Date) },
        expect.objectContaining({
          where: { user_id: 'user-uuid-1', revoked_at: null },
          transaction: mockTransaction,
        }),
      );
      expect(result).toEqual({ isProduction: false });
    });

    it('should reject an incorrect current password without updating password or revoking sessions', async () => {
      vi.mocked(argon2.verify).mockResolvedValue(false);

      await expect(
        usersService.changePassword('user-uuid-1', {
          currentPassword: 'WrongPassword@123',
          newPassword: 'NewPassword@123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(baseUser.update).not.toHaveBeenCalled();
      expect(mockUserSessionModel.update).not.toHaveBeenCalled();
    });

    it('should reject weak new passwords or identical new passwords via Zod', () => {
      const pipe = new ZodValidationPipe(changePasswordSchema);

      expect(() =>
        pipe.transform({
          currentPassword: 'OldPassword@123',
          newPassword: 'weak',
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        pipe.transform({
          currentPassword: 'SamePassword@123',
          newPassword: 'SamePassword@123',
        }),
      ).toThrow(BadRequestException);
    });
  });
});
