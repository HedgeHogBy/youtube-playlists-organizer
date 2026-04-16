/**
 * Unit tests for Auth.js v5 configuration
 * Requirements: 1.2, 1.3
 */

import { describe, it, expect, afterEach } from 'vitest';
import { authConfig, getAuthConfig, hasValidAccessToken, hasRefreshError, type YouTubeSession, type YouTubeJWT } from './next-auth';

describe('Auth.js Configuration', () => {
  describe('getAuthConfig', () => {
    const originalEnv = process.env.NEXT_PUBLIC_USE_MOCK_DATA;

    afterEach(() => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = originalEnv;
    });

    it('should return mock config when NEXT_PUBLIC_USE_MOCK_DATA is true', () => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
      const config = getAuthConfig();
      const mockProvider = typeof config.providers[0] === 'function' 
        ? config.providers[0]() 
        : config.providers[0];
      expect(mockProvider.id).toBe('mock-credentials');
    });

    it('should return real config when NEXT_PUBLIC_USE_MOCK_DATA is false', () => {
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'false';
      const config = getAuthConfig();
      expect(config).toBe(authConfig);
    });
  });

  describe('authConfig', () => {
    it('should have Google provider configured', () => {
      expect(authConfig.providers).toHaveLength(1);
      // Auth.js v5 providers are functions, check the first one exists
      expect(authConfig.providers[0]).toBeDefined();
    });

    it('should use JWT session strategy', () => {
      expect(authConfig.session?.strategy).toBe('jwt');
    });

    it('should have 30 day session max age', () => {
      expect(authConfig.session?.maxAge).toBe(30 * 24 * 60 * 60);
    });

    it('should have custom pages configured', () => {
      expect(authConfig.pages?.signIn).toBe('/');
      expect(authConfig.pages?.error).toBe('/');
    });

    it('should have jwt and session callbacks defined', () => {
      expect(authConfig.callbacks?.jwt).toBeDefined();
      expect(authConfig.callbacks?.session).toBeDefined();
    });
  });

  describe('JWT Callback', () => {
    const mockAccount = {
      access_token: 'mock-access-token',
      refresh_token: 'mock-refresh-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      provider: 'google',
      type: 'oauth' as const,
      providerAccountId: 'provider-123',
    };

    const mockUser = {
      id: 'user-123',
      name: 'Test User',
      email: 'test@example.com',
      image: 'https://example.com/avatar.jpg',
    };

    it('should store tokens on initial sign in', async () => {
      const jwtCallback = authConfig.callbacks?.jwt;
      if (!jwtCallback) throw new Error('JWT callback not defined');

      const result = await jwtCallback({
        token: {},
        account: mockAccount,
        user: mockUser,
        trigger: 'signIn',
      });

      expect(result).not.toBeNull();
      expect(result!.accessToken).toBe(mockAccount.access_token);
      expect(result!.refreshToken).toBe(mockAccount.refresh_token);
      expect(result!.accessTokenExpires).toBe(mockAccount.expires_at * 1000);
      expect(result!.channelId).toBe(mockUser.id);
      expect(result!.channelName).toBe(mockUser.name);
    });

    it('should return existing token if not expired', async () => {
      const jwtCallback = authConfig.callbacks?.jwt;
      if (!jwtCallback) throw new Error('JWT callback not defined');

      const existingToken: YouTubeJWT = {
        accessToken: 'existing-token',
        refreshToken: 'existing-refresh',
        accessTokenExpires: Date.now() + 3600000, // 1 hour from now
      };

      const result = await jwtCallback({
        token: existingToken,
        account: null,
        user: undefined as never,
        trigger: 'update',
      });

      expect(result).not.toBeNull();
      expect(result!.accessToken).toBe('existing-token');
    });
  });

  describe('Session Callback', () => {
    it('should expose access token and user info to session', async () => {
      const sessionCallback = authConfig.callbacks?.session;
      if (!sessionCallback) throw new Error('Session callback not defined');

      const mockToken: YouTubeJWT = {
        sub: 'user-123',
        accessToken: 'mock-access-token',
        channelId: 'channel-123',
        channelName: 'Test Channel',
      };

      const mockSession = {
        user: {
          id: 'user-123',
          name: 'Test User',
          email: 'test@example.com',
          image: 'https://example.com/avatar.jpg',
          emailVerified: null,
        },
        expires: new Date(Date.now() + 86400000),
        sessionToken: 'session-token',
        userId: 'user-123',
      };

      const result = await sessionCallback({
        session: mockSession as never,
        token: mockToken,
        user: mockSession.user as never,
        newSession: undefined,
        trigger: 'update',
      }) as YouTubeSession;

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.user?.id).toBe('user-123');
      expect(result.user?.channelId).toBe('channel-123');
      expect(result.user?.channelName).toBe('Test Channel');
    });

    it('should expose error if token refresh failed', async () => {
      const sessionCallback = authConfig.callbacks?.session;
      if (!sessionCallback) throw new Error('Session callback not defined');

      const mockToken: YouTubeJWT = {
        sub: 'user-123',
        error: 'RefreshAccessTokenError',
      };

      const mockSession = {
        user: {
          id: 'user-123',
          name: 'Test User',
          email: 'test@example.com',
          image: null,
          emailVerified: null,
        },
        expires: new Date(Date.now() + 86400000),
        sessionToken: 'session-token',
        userId: 'user-123',
      };

      const result = await sessionCallback({
        session: mockSession as never,
        token: mockToken,
        user: mockSession.user as never,
        newSession: undefined,
        trigger: 'update',
      }) as YouTubeSession;

      expect(result.error).toBe('RefreshAccessTokenError');
    });
  });
});

describe('Session Helper Functions', () => {
  describe('hasValidAccessToken', () => {
    it('should return true for session with valid access token', () => {
      const session: YouTubeSession = {
        accessToken: 'valid-token',
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasValidAccessToken(session)).toBe(true);
    });

    it('should return false for null session', () => {
      expect(hasValidAccessToken(null)).toBe(false);
    });

    it('should return false for session without access token', () => {
      const session: YouTubeSession = {
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasValidAccessToken(session)).toBe(false);
    });

    it('should return false for session with error', () => {
      const session: YouTubeSession = {
        accessToken: 'token',
        error: 'RefreshAccessTokenError',
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasValidAccessToken(session)).toBe(false);
    });
  });

  describe('hasRefreshError', () => {
    it('should return true for session with refresh error', () => {
      const session: YouTubeSession = {
        error: 'RefreshAccessTokenError',
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasRefreshError(session)).toBe(true);
    });

    it('should return false for null session', () => {
      expect(hasRefreshError(null)).toBe(false);
    });

    it('should return false for session without error', () => {
      const session: YouTubeSession = {
        accessToken: 'token',
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasRefreshError(session)).toBe(false);
    });

    it('should return false for different error type', () => {
      const session: YouTubeSession = {
        error: 'SomeOtherError',
        user: { name: 'Test' },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      expect(hasRefreshError(session)).toBe(false);
    });
  });
});
