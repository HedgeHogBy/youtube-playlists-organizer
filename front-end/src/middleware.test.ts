/**
 * Unit tests for Next.js Middleware
 * Requirements: 9.4
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware, config } from './middleware';

const mockAuth = vi.fn();

vi.mock('@/lib/next-auth', () => ({
  auth: (...args: unknown[]) => mockAuth(...args),
}));

function createRequest(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'));
}

describe('Next.js Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('module-level constants & config.matcher evaluation', () => {
    it('evaluates PROTECTED_ROUTES, PROTECTED_API_ROUTES, and config.matcher dynamically', async () => {
      vi.resetModules();
      const mod = await import('./middleware');

      expect(mod.config).toEqual({
        matcher: [
          '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
        ],
      });

      // Verify public route does not match any protected route (kills "" empty string route mutants)
      const publicRes = await mod.middleware(createRequest('/about'));
      expect(mockAuth).not.toHaveBeenCalled();
      expect(publicRes.status).toBe(200);

      // Verify every protected page route triggers auth check
      for (const pageRoute of [
        '/dashboard',
        '/videos',
        '/analyze',
        '/review',
        '/execute',
        '/restore',
      ]) {
        mockAuth.mockResolvedValueOnce(null);
        const res = await mod.middleware(createRequest(pageRoute));
        expect(res.status).toBe(307);
      }

      // Verify every protected API route triggers auth check
      for (const apiRoute of [
        '/api/playlists',
        '/api/analyze',
        '/api/backup',
        '/api/cache',
        '/api/execution',
      ]) {
        mockAuth.mockResolvedValueOnce(null);
        const res = await mod.middleware(createRequest(apiRoute));
        expect(res.status).toBe(401);
      }
    });

    it('defines expected route matcher pattern on static import', () => {
      expect(config.matcher).toEqual([
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
      ]);
    });
  });

  describe('public routes', () => {
    it.each(['/', '/about', '/api/auth/session', '/api/health'])(
      'skips auth and passes through for public route %s',
      async (route) => {
        const req = createRequest(route);
        const res = await middleware(req);

        expect(mockAuth).not.toHaveBeenCalled();
        expect(res.status).toBe(200);
        expect(res.headers.get('X-Session-Active')).toBeNull();
      },
    );
  });

  describe('unauthenticated access', () => {
    it.each([
      '/dashboard',
      '/dashboard/history',
      '/videos',
      '/analyze',
      '/review',
      '/execute',
      '/restore',
    ])(
      'redirects protected page %s to /?redirected=true with exact pathname "/" when unauthenticated',
      async (route) => {
        mockAuth.mockResolvedValueOnce(null);
        const req = createRequest(route);

        const originalClone = req.nextUrl.clone.bind(req.nextUrl);
        let assignedPathname: string | undefined;
        vi.spyOn(req.nextUrl, 'clone').mockImplementation(() => {
          const cloned = originalClone();
          const proto = Object.getPrototypeOf(cloned);
          const desc = Object.getOwnPropertyDescriptor(proto, 'pathname');
          Object.defineProperty(cloned, 'pathname', {
            get() {
              return desc?.get?.call(this);
            },
            set(val: string) {
              assignedPathname = val;
              desc?.set?.call(this, val);
            },
            configurable: true,
          });
          return cloned;
        });

        const res = await middleware(req);

        expect(assignedPathname).toBe('/');
        expect(res.status).toBe(307);
        const location = res.headers.get('location');
        expect(location).toBe('http://localhost:3000/?redirected=true');
      },
    );

    it('redirects protected page when session object exists but user is missing', async () => {
      mockAuth.mockResolvedValueOnce({ expires: '2026-01-01' });
      const req = createRequest('/dashboard');

      const res = await middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'http://localhost:3000/?redirected=true',
      );
    });

    it.each([
      '/api/playlists',
      '/api/playlists/WL/videos',
      '/api/analyze',
      '/api/backup',
      '/api/cache',
      '/api/execution',
    ])(
      'returns 401 JSON for protected API route %s when unauthenticated',
      async (route) => {
        mockAuth.mockResolvedValueOnce(null);
        const req = createRequest(route);

        const res = await middleware(req);

        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body).toEqual({
          error: 'Unauthorized',
          message: 'Authentication required',
        });
      },
    );
  });

  describe('expired session (RefreshAccessTokenError)', () => {
    it.each([
      '/dashboard',
      '/videos',
      '/analyze',
      '/review',
      '/execute',
      '/restore',
    ])(
      'redirects protected page %s to /?session_expired=true with exact pathname "/" on RefreshAccessTokenError',
      async (route) => {
        mockAuth.mockResolvedValueOnce({
          user: { id: 'user-1' },
          error: 'RefreshAccessTokenError',
        });
        const req = createRequest(route);

        const originalClone = req.nextUrl.clone.bind(req.nextUrl);
        let assignedPathname: string | undefined;
        vi.spyOn(req.nextUrl, 'clone').mockImplementation(() => {
          const cloned = originalClone();
          const proto = Object.getPrototypeOf(cloned);
          const desc = Object.getOwnPropertyDescriptor(proto, 'pathname');
          Object.defineProperty(cloned, 'pathname', {
            get() {
              return desc?.get?.call(this);
            },
            set(val: string) {
              assignedPathname = val;
              desc?.set?.call(this, val);
            },
            configurable: true,
          });
          return cloned;
        });

        const res = await middleware(req);

        expect(assignedPathname).toBe('/');
        expect(res.status).toBe(307);
        expect(res.headers.get('location')).toBe(
          'http://localhost:3000/?session_expired=true',
        );
      },
    );

    it.each([
      '/api/playlists',
      '/api/analyze',
      '/api/backup',
      '/api/cache',
      '/api/execution',
    ])(
      'returns 401 SessionExpired JSON for protected API route %s on RefreshAccessTokenError',
      async (route) => {
        mockAuth.mockResolvedValueOnce({
          user: { id: 'user-1' },
          error: 'RefreshAccessTokenError',
        });
        const req = createRequest(route);

        const res = await middleware(req);

        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body).toEqual({
          error: 'SessionExpired',
          message: 'Your session has expired. Please sign in again.',
        });
      },
    );
  });

  describe('authenticated valid session', () => {
    it('passes through and sets session headers with user id for protected page', async () => {
      mockAuth.mockResolvedValueOnce({
        user: { id: 'user-abc-123', name: 'Alice' },
      });
      const req = createRequest('/dashboard');

      const res = await middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Session-Active')).toBe('true');
      expect(res.headers.get('X-Session-User')).toBe('user-abc-123');
    });

    it('falls back to "unknown" in X-Session-User header when user.id is missing or empty', async () => {
      mockAuth.mockResolvedValueOnce({
        user: { id: '', name: 'Anonymous' },
      });
      const req = createRequest('/api/playlists');

      const res = await middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('X-Session-Active')).toBe('true');
      expect(res.headers.get('X-Session-User')).toBe('unknown');
    });
  });
});
