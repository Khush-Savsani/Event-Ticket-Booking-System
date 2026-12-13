import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { hashWithArgon2id, verifyArgon2Hash } from '@/common/security/password-hash.util.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User, UserRole } from '@/database/models/user.model.js';
import { USERS_MESSAGES } from '@/users/constants/users.messages.js';
import { ChangePasswordDto } from '@/users/dto/change-password.dto.js';
import { UpdateProfileDto } from '@/users/dto/update-profile.dto.js';

export interface UserProfileResponse {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  createdAt: Date;
}

export interface UpdateProfileResponse {
  message: string;
  user: UserProfileResponse;
}

export interface ChangePasswordResult {
  isProduction: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(UserSession)
    private readonly userSessionModel: typeof UserSession,
    private readonly sequelize: Sequelize,
    private readonly configService: ConfigService,
  ) {}

  async getProfile(userId: string): Promise<UserProfileResponse> {
    const user = await this.userModel.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(USERS_MESSAGES.USER_NOT_FOUND);
    }

    return this.toProfileResponse(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UpdateProfileResponse> {
    const user = await this.userModel.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(USERS_MESSAGES.USER_NOT_FOUND);
    }

    await user.update({ name: dto.name });

    return {
      message: USERS_MESSAGES.PROFILE_UPDATED,
      user: this.toProfileResponse(user),
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<ChangePasswordResult> {
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    await this.sequelize.transaction(async (transaction) => {
      const user = await this.userModel.findOne({
        where: { id: userId },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (!user) {
        throw new NotFoundException(USERS_MESSAGES.USER_NOT_FOUND);
      }

      const isCurrentValid = await verifyArgon2Hash(user.password_hash, dto.currentPassword);
      if (!isCurrentValid) {
        throw new BadRequestException(USERS_MESSAGES.INVALID_CURRENT_PASSWORD);
      }

      const newPasswordHash = await hashWithArgon2id(dto.newPassword);
      const now = new Date();

      await user.update({ password_hash: newPasswordHash }, { transaction });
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

    return { isProduction };
  }

  private toProfileResponse(user: User): UserProfileResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.is_email_verified,
      createdAt: user.created_at,
    };
  }
}
