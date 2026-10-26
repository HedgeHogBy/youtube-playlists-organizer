import { Test, type TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockPrismaService = {
    user: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  const mockJwtService = {
    sign: jest.fn().mockReturnValue('mock-jwt-token'),
    verify: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should login and return an access token', () => {
    const user = { id: '1', email: 'test@example.com' };
    const result = service.login(user);
    expect(result).toEqual({ accessToken: 'mock-jwt-token' });
    expect(mockJwtService.sign).toHaveBeenCalledWith({
      email: 'test@example.com',
      sub: '1',
    });
  });

  it('should validate and upsert a Google user including refreshToken when provided', async () => {
    const profile = {
      id: 'google-123',
      emails: [{ value: 'test@example.com' }],
      displayName: 'Test User',
      photos: [{ value: 'https://example.com/photo.jpg' }],
    };

    const mockUser = {
      id: '1',
      googleId: 'google-123',
      email: 'test@example.com',
    };
    mockPrismaService.user.upsert.mockResolvedValue(mockUser);

    const result = await service.validateGoogleUser(
      profile,
      'access-token',
      'refresh-token',
    );
    expect(result).toEqual(mockUser);
    expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
      where: { googleId: 'google-123' },
      update: {
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      },
      create: {
        googleId: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      },
    });
  });

  it('should omit refreshToken from update when refreshToken is empty and handle missing emails/photos', async () => {
    const profile = {
      id: 'google-456',
      displayName: 'No Email Or Photo',
    };
    mockPrismaService.user.upsert.mockResolvedValue({ id: '2' });

    await service.validateGoogleUser(profile, 'access-token', '');

    expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
      where: { googleId: 'google-456' },
      update: {
        email: undefined,
        name: 'No Email Or Photo',
        profilePicture: undefined,
        accessToken: 'access-token',
      },
      create: {
        googleId: 'google-456',
        email: undefined,
        name: 'No Email Or Photo',
        profilePicture: undefined,
        accessToken: 'access-token',
        refreshToken: '',
      },
    });
  });

  it('should execute logout without error', async () => {
    await expect(service.logout('1')).resolves.toBeUndefined();
  });
});
