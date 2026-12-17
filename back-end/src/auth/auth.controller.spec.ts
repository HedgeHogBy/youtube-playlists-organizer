import { Test, type TestingModule } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    validateGoogleUser: jest.fn(),
    login: jest.fn().mockReturnValue({ accessToken: 'mock-jwt-token' }),
    logout: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('googleAuth initiates Google OAuth flow', async () => {
    await expect(
      controller.googleAuth({} as unknown as Request),
    ).resolves.toBeUndefined();
  });

  it('initiateYoutubeAuth returns /api/auth/google in live mode and signs in mock user in mock mode', async () => {
    const prevMock = process.env.USE_MOCK_DATA;
    delete process.env.USE_MOCK_DATA;
    delete process.env.NEXT_PUBLIC_USE_MOCK_DATA;

    const res = {
      cookie: jest.fn(),
    } as unknown as Response;

    try {
      const liveResult = await controller.initiateYoutubeAuth(res);
      expect(liveResult).toEqual({ authUrl: '/api/auth/google' });
      expect(res.cookie).not.toHaveBeenCalled();

      process.env.USE_MOCK_DATA = 'true';
      mockAuthService.validateGoogleUser.mockResolvedValueOnce({
        id: 'mock-u1',
        email: 'mock-user@example.com',
        accessToken: 'mock-youtube-access-token',
      });
      const mockResult = await controller.initiateYoutubeAuth(res);
      expect(mockResult).toEqual({
        authUrl: 'http://localhost:3000/dashboard',
      });
      expect(res.cookie).toHaveBeenCalledWith(
        'SessionToken',
        'mock-jwt-token',
        expect.objectContaining({ httpOnly: true }),
      );
    } finally {
      if (prevMock === undefined) {
        delete process.env.USE_MOCK_DATA;
      } else {
        process.env.USE_MOCK_DATA = prevMock;
      }
    }
  });

  it('disconnect revokes OAuth token, clears SessionToken cookie, and returns success: true', async () => {
    const res = {
      clearCookie: jest.fn(),
    } as unknown as Response;

    const result = await controller.disconnect(
      { user: { id: 'u1', accessToken: 'tok' } } as unknown as Request,
      res,
    );
    expect(mockAuthService.logout).toHaveBeenCalledWith('u1', 'tok');
    expect(result).toEqual({ success: true });
    expect(res.clearCookie).toHaveBeenCalledWith('SessionToken');
  });

  it('disconnect clears SessionToken cookie without calling logout when req.user is missing', async () => {
    const res = {
      clearCookie: jest.fn(),
    } as unknown as Response;

    const result = await controller.disconnect(
      { user: undefined } as unknown as Request,
      res,
    );
    expect(mockAuthService.logout).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true });
    expect(res.clearCookie).toHaveBeenCalledWith('SessionToken');
  });

  it('attaches OptionalJwtAuthGuard to disconnect and allows missing or errored sessions', () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'disconnect',
    )?.value as object;
    const guards = Reflect.getMetadata(GUARDS_METADATA, descriptor) as
      unknown[] | undefined;
    expect(guards).toContain(OptionalJwtAuthGuard);

    const guard = new OptionalJwtAuthGuard();
    const user = { id: 'u1', accessToken: 'tok' };
    expect(guard.handleRequest(null, user)).toBe(user);
    expect(guard.handleRequest(null, false)).toBeNull();
    expect(guard.handleRequest(new Error('invalid token'), false)).toBeNull();
  });

  it('disconnect clears SessionToken cookie without calling logout when req.user is missing', async () => {
    const res = {
      clearCookie: jest.fn(),
    } as unknown as Response;

    const result = await controller.disconnect(
      { user: undefined } as unknown as Request,
      res,
    );
    expect(mockAuthService.logout).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true });
    expect(res.clearCookie).toHaveBeenCalledWith('SessionToken');
  });

  it('attaches OptionalJwtAuthGuard to disconnect and allows missing or errored sessions', () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'disconnect',
    )?.value as object;
    const guards = Reflect.getMetadata(GUARDS_METADATA, descriptor) as
      unknown[] | undefined;
    expect(guards).toContain(OptionalJwtAuthGuard);

    const guard = new OptionalJwtAuthGuard();
    const user = { id: 'u1', accessToken: 'tok' };
    expect(guard.handleRequest(null, user)).toBe(user);
    expect(guard.handleRequest(null, false)).toBeNull();
    expect(guard.handleRequest(new Error('invalid token'), false)).toBeNull();
  });

  it('googleAuthRedirect redirects to /auth/error when req.user is missing', async () => {
    const res = {
      redirect: jest.fn().mockReturnValue('redirected-error'),
      cookie: jest.fn(),
    } as unknown as Response;

    const result = await controller.googleAuthRedirect(
      { user: undefined } as unknown as Request,
      res,
    );

    expect(res.redirect).toHaveBeenCalledWith(
      'http://localhost:3000/auth/error',
    );
    expect(res.cookie).not.toHaveBeenCalled();
    expect(result).toBe('redirected-error');
  });

  it('googleAuthRedirect sets SessionToken cookie and redirects to /dashboard when user is present', async () => {
    const res = {
      redirect: jest.fn().mockReturnValue('redirected-dashboard'),
      cookie: jest.fn(),
    } as unknown as Response;
    const user = { id: 'u1', email: 'u1@example.com' };

    const result = await controller.googleAuthRedirect(
      { user } as unknown as Request,
      res,
    );

    expect(mockAuthService.login).toHaveBeenCalledWith(user);
    expect(res.cookie).toHaveBeenCalledWith('SessionToken', 'mock-jwt-token', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000,
    });
    expect(res.redirect).toHaveBeenCalledWith(
      'http://localhost:3000/dashboard',
    );
    expect(result).toBe('redirected-dashboard');
  });

  it('getSession returns the authenticated user from request without exposing raw OAuth tokens', async () => {
    const user = {
      id: 'u1',
      email: 'u1@example.com',
      accessToken: 'secret-token',
    };
    const session = await controller.getSession({
      user,
    } as unknown as Request);

    expect(session).toEqual({
      user: { id: 'u1', email: 'u1@example.com' },
    });
  });

  it('logout calls authService.logout with accessToken, clears SessionToken cookie, and redirects to /', async () => {
    const res = {
      clearCookie: jest.fn(),
      redirect: jest.fn().mockReturnValue('redirected-root'),
    } as unknown as Response;

    const result = await controller.logout(
      {
        user: { id: 'u1', accessToken: 'ya29.token' },
      } as unknown as Request,
      res,
    );

    expect(mockAuthService.logout).toHaveBeenCalledWith('u1', 'ya29.token');
    expect(res.clearCookie).toHaveBeenCalledWith('SessionToken');
    expect(res.redirect).toHaveBeenCalledWith('http://localhost:3000/');
    expect(result).toBe('redirected-root');
  });

  it('uses FRONTEND_URL environment variable for redirects when configured', async () => {
    const prev = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'https://playlists.example.com/';

    try {
      const res = {
        redirect: jest.fn().mockReturnValue('redirected-custom'),
        cookie: jest.fn(),
        clearCookie: jest.fn(),
      } as unknown as Response;

      await controller.googleAuthRedirect(
        { user: undefined } as unknown as Request,
        res,
      );
      expect(res.redirect).toHaveBeenCalledWith(
        'https://playlists.example.com/auth/error',
      );

      await controller.logout(
        { user: { id: 'u1' } } as unknown as Request,
        res,
      );
      expect(res.redirect).toHaveBeenCalledWith(
        'https://playlists.example.com/',
      );
    } finally {
      if (prev === undefined) {
        delete process.env.FRONTEND_URL;
      } else {
        process.env.FRONTEND_URL = prev;
      }
    }
  });
});
