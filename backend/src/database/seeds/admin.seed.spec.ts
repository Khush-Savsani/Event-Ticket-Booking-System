import * as argon2 from 'argon2';
import { Sequelize } from 'sequelize-typescript';
import { User, UserRole } from '@/database/models/user.model.js';
import { seedAdminUser } from '@/database/seeds/admin.seed.js';

vi.mock('argon2', () => ({
  argon2id: 2,
  hash: vi.fn(),
}));

describe('seedAdminUser', () => {
  const mockTransaction = {
    LOCK: { UPDATE: 'UPDATE' },
  };

  const mockUserModel = {
    findOne: vi.fn(),
    create: vi.fn(),
  };

  const mockSequelize = {
    transaction: vi.fn(
      async (callback: (transaction: typeof mockTransaction) => Promise<unknown>) =>
        callback(mockTransaction),
    ),
  } as unknown as Sequelize;

  const validEnv = {
    ADMIN_SEED_NAME: 'Admin',
    ADMIN_SEED_EMAIL: 'admin@gmail.com',
    ADMIN_SEED_PASSWORD: 'AdminPassword@123',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(argon2.hash).mockResolvedValue('$argon2id$hashedadmin');
    mockUserModel.findOne.mockResolvedValue(null);
    mockUserModel.create.mockResolvedValue({ id: 'admin-uuid-1' });
  });

  it('should create the administrator with Argon2id hash, ADMIN role, and verified email when missing', async () => {
    const result = await seedAdminUser(
      mockUserModel as unknown as typeof User,
      mockSequelize,
      validEnv,
    );

    expect(result.status).toBe('created');
    expect(argon2.hash).toHaveBeenCalledWith('AdminPassword@123', {
      type: argon2.argon2id,
    });
    expect(mockUserModel.create).toHaveBeenCalledWith(
      {
        name: 'Admin',
        email: 'admin@gmail.com',
        password_hash: '$argon2id$hashedadmin',
        role: UserRole.ADMIN,
        is_email_verified: true,
      },
      expect.objectContaining({ transaction: mockTransaction }),
    );
  });

  it('should be idempotent and not overwrite when an ADMIN account already exists', async () => {
    mockUserModel.findOne.mockResolvedValue({
      id: 'existing-admin-id',
      email: 'admin@gmail.com',
      role: UserRole.ADMIN,
    });

    const first = await seedAdminUser(
      mockUserModel as unknown as typeof User,
      mockSequelize,
      validEnv,
    );
    const second = await seedAdminUser(
      mockUserModel as unknown as typeof User,
      mockSequelize,
      validEnv,
    );

    expect(first.status).toBe('already_exists');
    expect(second.status).toBe('already_exists');
    expect(mockUserModel.create).not.toHaveBeenCalled();
  });

  it('should throw an error and not promote an existing non-ADMIN user', async () => {
    mockUserModel.findOne.mockResolvedValue({
      id: 'normal-user-id',
      email: 'admin@gmail.com',
      role: UserRole.USER,
    });

    await expect(
      seedAdminUser(mockUserModel as unknown as typeof User, mockSequelize, validEnv),
    ).rejects.toThrow(/non-admin account/i);
    expect(mockUserModel.create).not.toHaveBeenCalled();
  });
});
