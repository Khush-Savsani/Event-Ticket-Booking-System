import { ConflictException, Inject, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface UserRecord {
  id?: string;
  name: string;
  email: string;
  password?: string;
  role: string;
  is_email_verified: boolean;
  toJSON?: () => Omit<UserRecord, 'toJSON'>;
}

export type RegisteredUser = Omit<UserRecord, 'password' | 'toJSON'>;

interface UserModel {
  findOne(options: { where: { email: string } }): Promise<UserRecord | null>;
  create(data: {
    name: string;
    email: string;
    password: string;
    role: string;
    is_email_verified: boolean;
  }): Promise<UserRecord>;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject('USER_MODEL')
    private readonly userModel: UserModel,
  ) {}

  /**
   * Registers a new unverified user with a default USER role and Argon2id password hash.
   */
  async register(registrationDetails: RegisterInput): Promise<RegisteredUser> {
    const normalizedEmail = registrationDetails.email.trim().toLowerCase();

    const existingUser = await this.userModel.findOne({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(registrationDetails.password, {
      type: argon2.argon2id,
    });

    const createdUser = await this.userModel.create({
      name: registrationDetails.name,
      email: normalizedEmail,
      password: passwordHash,
      role: 'USER',
      is_email_verified: false,
    });

    const plainUser: Omit<UserRecord, 'toJSON'> =
      typeof createdUser.toJSON === 'function' ? createdUser.toJSON() : { ...createdUser };
    const { password: _password, ...safeUser } = plainUser;

    return safeUser;
  }
}
