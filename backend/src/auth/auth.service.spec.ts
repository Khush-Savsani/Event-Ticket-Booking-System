import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { AuthService } from '@/auth/auth.service.js';

vi.mock('argon2', () => ({
  argon2id: 2,
  hash: vi.fn(),
}));

describe('AuthService', () => {
  let authService: AuthService;

  const mockUserModel = {
    findOne: vi.fn(),
    create: vi.fn(),
  };

  const mockSessionModel = {
    create: vi.fn(),
  };

  const mockJwtService = {
    sign: vi.fn(),
    signAsync: vi.fn(),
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
    mockUserModel.findOne.mockResolvedValue(null);
    mockUserModel.create.mockImplementation(async (data: Record<string, unknown>) => ({
      id: 'user-uuid-1',
      ...data,
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: 'USER_MODEL', useValue: mockUserModel },
        { provide: 'SESSION_MODEL', useValue: mockSessionModel },
        { provide: 'JWT_SERVICE', useValue: mockJwtService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('should create a new user with is_email_verified set to false when valid registration details are provided', async () => {
      const createdUser = await authService.register(validRegistrationDetails);

      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: validRegistrationDetails.name,
          email: validRegistrationDetails.email,
          is_email_verified: false,
        }),
      );
      expect(createdUser).toMatchObject({
        name: validRegistrationDetails.name,
        email: validRegistrationDetails.email,
        is_email_verified: false,
      });
    });

    it('should store the password as an Argon2id hash and never as plain text', async () => {
      const createdUser = (await authService.register(validRegistrationDetails)) as Record<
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
          password: hashedPassword,
        }),
      );
      expect(mockUserModel.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          password: validRegistrationDetails.password,
        }),
      );
      expect(createdUser.password).not.toBe(validRegistrationDetails.password);
    });

    it('should reject duplicate email addresses', async () => {
      mockUserModel.findOne.mockResolvedValue({
        id: 'existing-user-id',
        email: validRegistrationDetails.email,
      });

      await expect(authService.register(validRegistrationDetails)).rejects.toThrow(
        ConflictException,
      );
      expect(mockUserModel.create).not.toHaveBeenCalled();
    });

    it('should normalize email addresses to lowercase', async () => {
      const mixedCaseDetails = {
        ...validRegistrationDetails,
        email: 'Jane.Doe@EXAMPLE.COM',
      };

      const createdUser = await authService.register(mixedCaseDetails);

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
      );
      expect(createdUser).toMatchObject({
        email: 'jane.doe@example.com',
      });
    });

    it('should assign the default USER role to new users', async () => {
      const createdUser = await authService.register(validRegistrationDetails);

      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'USER',
        }),
      );
      expect(createdUser).toMatchObject({
        role: 'USER',
      });
    });

    it('should not create a user session during registration', async () => {
      const createdUser = (await authService.register(validRegistrationDetails)) as Record<
        string,
        unknown
      >;

      expect(mockSessionModel.create).not.toHaveBeenCalled();
      expect(createdUser).not.toHaveProperty('session');
      expect(createdUser).not.toHaveProperty('sessionId');
    });

    it('should not generate authentication tokens during registration', async () => {
      const createdUser = (await authService.register(validRegistrationDetails)) as Record<
        string,
        unknown
      >;

      expect(mockJwtService.sign).not.toHaveBeenCalled();
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
      expect(createdUser).not.toHaveProperty('token');
      expect(createdUser).not.toHaveProperty('accessToken');
      expect(createdUser).not.toHaveProperty('access_token');
      expect(createdUser).not.toHaveProperty('refreshToken');
      expect(createdUser).not.toHaveProperty('refresh_token');
    });
  });
});
