import { Test, type TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { encryptToken, decryptToken } from './token-crypto';

describe('AuthService & token-crypto (Option 1 stateless encrypted cookie)', () => {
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

  it('encrypts and decrypts OAuth access tokens with AES-256-GCM and rejects tampered ciphertext', () => {
    const raw = 'ya29.a0AfH6SMBx-secret-google-token';
    const ciphertext = encryptToken(raw, 'test-secret-key-32-bytes-minimum');
    expect(ciphertext).toMatch(/^v1:/);
    expect(ciphertext).not.toContain(raw);

    const decrypted = decryptToken(
      ciphertext,
      'test-secret-key-32-bytes-minimum',
    );
    expect(decrypted).toBe(raw);

    // Wrong key returns null
    expect(decryptToken(ciphertext, 'wrong-key')).toBeNull();
    // Tampered ciphertext returns null
    expect(
      decryptToken(`${ciphertext}tampered`, 'test-secret-key-32-bytes-minimum'),
    ).toBeNull();
    // Malformed payloads return null
    expect(decryptToken(null)).toBeNull();
    expect(decryptToken('not-v1')).toBeNull();
    expect(decryptToken('v1:only-two:parts')).toBeNull();
    expect(decryptToken('v1:short:tag:data')).toBeNull();
    expect(() => encryptToken('')).toThrow('Cannot encrypt an empty token.');
  });

  it('should login and embed encrypted accessToken (eat) in JWT payload when provided', () => {
    const user = {
      id: '1',
      email: 'test@example.com',
      accessToken: 'ya29.live-google-token',
    };
    const result = service.login(user);
    expect(result).toEqual({ accessToken: 'mock-jwt-token' });
    expect(mockJwtService.sign).toHaveBeenCalledTimes(1);
    const signedPayload = mockJwtService.sign.mock.calls[0][0] as {
      email: string;
      sub: string;
      eat?: string;
    };
    expect(signedPayload.email).toBe('test@example.com');
    expect(signedPayload.sub).toBe('1');
    expect(signedPayload.eat).toMatch(/^v1:/);
    expect(decryptToken(signedPayload.eat)).toBe('ya29.live-google-token');
  });

  it('should login without eat claim when user has no accessToken', () => {
    const user = { id: '1', email: 'test@example.com' };
    const result = service.login(user);
    expect(result).toEqual({ accessToken: 'mock-jwt-token' });
    expect(mockJwtService.sign).toHaveBeenCalledWith({
      email: 'test@example.com',
      sub: '1',
    });
  });

  it('should validate and upsert a Google user without persisting tokens in MySQL', async () => {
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

    const result = await service.validateGoogleUser(profile, 'access-token');
    expect(result).toEqual({
      ...mockUser,
      accessToken: 'access-token',
    });
    expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
      where: { googleId: 'google-123' },
      update: {
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
        accessToken: null,
        refreshToken: null,
      },
      create: {
        googleId: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
      },
    });
  });

  it('should handle missing emails/photos during Google user upsert', async () => {
    const profile = {
      id: 'google-456',
      displayName: 'No Email Or Photo',
    };
    mockPrismaService.user.upsert.mockResolvedValue({ id: '2' });

    const res = await service.validateGoogleUser(profile, 'access-token');
    expect(res.accessToken).toBe('access-token');

    expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
      where: { googleId: 'google-456' },
      update: {
        email: undefined,
        name: 'No Email Or Photo',
        profilePicture: undefined,
        accessToken: null,
        refreshToken: null,
      },
      create: {
        googleId: 'google-456',
        email: undefined,
        name: 'No Email Or Photo',
        profilePicture: undefined,
      },
    });
  });

  it('should revoke token with Google on logout when oauthAccessToken is provided', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({ ok: true } as unknown as Response);

    await expect(
      service.logout('1', 'ya29.token-to-revoke'),
    ).resolves.toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://oauth2.googleapis.com/revoke?token=ya29.token-to-revoke',
      expect.objectContaining({ method: 'POST' }),
    );
    fetchSpy.mockRestore();
  });
});
