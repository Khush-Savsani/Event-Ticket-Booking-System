import { UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { hashWithArgon2id } from '@/common/security/password-hash.util.js';
import { User, UserRole } from '@/database/models/user.model.js';

export interface AdminSeedEnv {
  ADMIN_SEED_NAME?: string;
  ADMIN_SEED_EMAIL?: string;
  ADMIN_SEED_PASSWORD?: string;
}

export interface AdminSeedResult {
  status: 'created' | 'already_exists';
  message: string;
}

export function validateAdminSeedEnv(env: AdminSeedEnv): {
  name: string;
  email: string;
  password: string;
} {
  const name = env.ADMIN_SEED_NAME?.trim();
  const email = env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_SEED_PASSWORD;

  if (!name || !email || !password || password.trim().length === 0) {
    throw new Error(
      'Missing required environment variables: ADMIN_SEED_NAME, ADMIN_SEED_EMAIL, and ADMIN_SEED_PASSWORD must all be set.',
    );
  }

  return { name, email, password };
}

export async function seedAdminUser(
  userModel: typeof User,
  sequelize: Sequelize,
  env: AdminSeedEnv,
): Promise<AdminSeedResult> {
  const { name, email, password } = validateAdminSeedEnv(env);

  try {
    return await sequelize.transaction(async (transaction) => {
      const existingUser = await userModel.findOne({
        where: { email },
        lock: transaction.LOCK.UPDATE,
        transaction,
      });

      if (existingUser) {
        if (existingUser.role === UserRole.ADMIN) {
          return {
            status: 'already_exists',
            message: `Administrator account (${email}) already exists. Skipping seed.`,
          };
        }

        throw new Error(
          `Cannot seed administrator: email (${email}) is already assigned to a non-admin account (${existingUser.role}) and requires manual review.`,
        );
      }

      const passwordHash = await hashWithArgon2id(password);

      await userModel.create(
        {
          name,
          email,
          password_hash: passwordHash,
          role: UserRole.ADMIN,
          is_email_verified: true,
        },
        { transaction },
      );

      return {
        status: 'created',
        message: `Administrator account (${email}) created successfully.`,
      };
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      const existingUser = await userModel.findOne({ where: { email } });
      if (existingUser && existingUser.role === UserRole.ADMIN) {
        return {
          status: 'already_exists',
          message: `Administrator account (${email}) already exists. Skipping seed.`,
        };
      }

      throw new Error(
        `Cannot seed administrator: email (${email}) is already assigned to a non-admin account and requires manual review.`,
      );
    }

    throw error;
  }
}
