/**
 * Unit tests for session management utilities
 * Requirements: 9.4
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getSessionStatus,
  isSessionActive,
  getAccessToken,
  SessionActivityTracker,
  createSessionChecker,
} from './session';
import { auth, type YouTubeSession } from '@/lib/next-auth';

const mockGetCookie = vi.fn();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (...args: unknown[]) => mockGetCookie(...args),
  })),
}));

describe('Session Utilities', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    global.fetch = originalFetch;
  });

  describe('getSessionStatus', () => {
    it('returns unauthenticated when /api/auth/session response is not ok', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      const result = await getSessionStatus();

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(result).toEqual({
        status: 'unauthenticated',
        session: null,
        message: 'No active session found',
      });
    });

    it('returns unauthenticated when response JSON is null', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => null,
      });

      const result = await getSessionStatus();

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(result).toEqual({
        status: 'unauthenticated',
        session: null,
      });
      expect(result.message).toBeUndefined();
    });

    it('returns unauthenticated when session has no user', async () => {
      const emptySession = {} as YouTubeSession;
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => emptySession,
      });

      const result = await getSessionStatus();

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(result).toEqual({
        status: 'unauthenticated',
        session: emptySession,
      });
      expect(result.message).toBeUndefined();
    });

    it('returns active when session has a user', async () => {
      const session: YouTubeSession = {
        user: { id: 'u1', name: 'User' },
        accessToken: 'valid-token-123',
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => session,
      });

      const result = await getSessionStatus();

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(result).toEqual({
        status: 'active',
        session,
      });
      expect(result.message).toBeUndefined();
    });

    it('catches errors from fetch, logs them, and returns unauthenticated', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const testError = new Error('Network failure');
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        testError,
      );

      const result = await getSessionStatus();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error checking session status:',
        testError,
      );
      expect(result).toEqual({
        status: 'unauthenticated',
        session: null,
        message: 'Failed to check session status',
      });
    });
  });

  describe('isSessionActive', () => {
    it('returns true when session status is active', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: { id: 'u1' },
          accessToken: 'token-123',
        }),
      });

      expect(await isSessionActive()).toBe(true);
    });

    it('returns false when session status is unauthenticated (non-ok response)', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      expect(await isSessionActive()).toBe(false);
    });

    it('returns false when session has no user', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({}),
      });

      expect(await isSessionActive()).toBe(false);
    });
  });

  describe('getAccessToken', () => {
    it('returns accessToken when session is active and accessToken is present', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: { id: 'u1' },
          accessToken: 'my-secret-token',
        }),
      });

      expect(await getAccessToken()).toBe('my-secret-token');
    });

    it('returns null when session is unauthenticated (non-ok response)', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      expect(await getAccessToken()).toBeNull();
    });

    it('returns null when status is unauthenticated even if accessToken field exists on payload', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          accessToken: 'stale-token-without-user',
        }),
      });

      expect(await getAccessToken()).toBeNull();
    });

    it('returns null when session is active but has no accessToken', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: { id: 'u1' },
        }),
      });

      expect(await getAccessToken()).toBeNull();
    });

    it('returns null when session is active but accessToken is empty string', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: { id: 'u1' },
          accessToken: '',
        }),
      });

      expect(await getAccessToken()).toBeNull();
    });
  });

  describe('SessionActivityTracker', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    });

    it('initializes with current time and reports 0 idle time initially', () => {
      const tracker = new SessionActivityTracker();
      expect(tracker.getIdleTime()).toBe(0);

      vi.advanceTimersByTime(5000);
      expect(tracker.getIdleTime()).toBe(5000);
    });

    it('resetActivity updates lastActivityTime to current time', () => {
      const tracker = new SessionActivityTracker();
      vi.advanceTimersByTime(10000);
      expect(tracker.getIdleTime()).toBe(10000);

      tracker.resetActivity();
      expect(tracker.getIdleTime()).toBe(0);
    });

    it('registers window event listeners on start and updates activity on events', () => {
      const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
      const tracker = new SessionActivityTracker();

      tracker.start();

      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'mousedown',
        expect.any(Function),
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'keydown',
        expect.any(Function),
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'scroll',
        expect.any(Function),
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'touchstart',
        expect.any(Function),
      );

      // Advance time and trigger each event to verify activity reset
      for (const eventType of [
        'mousedown',
        'keydown',
        'scroll',
        'touchstart',
      ]) {
        vi.advanceTimersByTime(5000);
        expect(tracker.getIdleTime()).toBe(5000);
        window.dispatchEvent(new Event(eventType));
        expect(tracker.getIdleTime()).toBe(0);
      }

      tracker.stop();
    });

    it('checks idle timeout every minute and triggers onSessionExpired only when strictly > 30 minutes', () => {
      const consoleWarnSpy = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => {});
      const onExpired = vi.fn();
      const tracker = new SessionActivityTracker(onExpired);

      tracker.start();

      // Advance exactly 30 minutes (30 * 60 * 1000 = 1,800,000 ms)
      // At exactly 30 minutes, idleTime === IDLE_TIMEOUT, so idleTime > IDLE_TIMEOUT is false
      vi.advanceTimersByTime(30 * 60 * 1000);
      expect(onExpired).not.toHaveBeenCalled();
      expect(consoleWarnSpy).not.toHaveBeenCalled();

      // Advance 1 more minute (31 minutes total) -> idleTime > IDLE_TIMEOUT is true
      vi.advanceTimersByTime(60 * 1000);
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Session idle timeout reached',
      );
      expect(onExpired).toHaveBeenCalledTimes(1);

      tracker.stop();
    });

    it('handles missing onSessionExpired callback gracefully when idle timeout is reached', () => {
      const consoleWarnSpy = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => {});
      const tracker = new SessionActivityTracker();

      tracker.start();
      vi.advanceTimersByTime(31 * 60 * 1000);

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Session idle timeout reached',
      );
      tracker.stop();
    });

    it('clears interval and removes event listeners on stop', () => {
      const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
      const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
      const onExpired = vi.fn();
      const tracker = new SessionActivityTracker(onExpired);

      tracker.start();
      tracker.stop();

      expect(clearIntervalSpy).toHaveBeenCalled();
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'mousedown',
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'keydown',
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'scroll',
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'touchstart',
        expect.any(Function),
      );

      // Advancing time after stop should not trigger onExpired
      vi.advanceTimersByTime(60 * 60 * 1000);
      expect(onExpired).not.toHaveBeenCalled();

      // Calling stop again when interval is already null should not call clearInterval again
      clearIntervalSpy.mockClear();
      tracker.stop();
      expect(clearIntervalSpy).not.toHaveBeenCalled();
    });
  });

  describe('createSessionChecker', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      global.fetch = vi.fn();
    });

    it('checks /api/auth/session at default 5 minute interval and does not call onSessionExpired when ok', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        status: 200,
      });
      const onExpired = vi.fn();

      const cleanup = createSessionChecker(onExpired);

      // Before 5 minutes, fetch not called
      vi.advanceTimersByTime(5 * 60 * 1000 - 1);
      expect(global.fetch).not.toHaveBeenCalled();

      // At 5 minutes, fetch called
      await vi.advanceTimersByTimeAsync(1);
      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(onExpired).not.toHaveBeenCalled();

      cleanup();
    });

    it('calls onSessionExpired when response.ok is false', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
      });
      const onExpired = vi.fn();

      const cleanup = createSessionChecker(onExpired, 1000);

      await vi.advanceTimersByTimeAsync(1000);
      expect(global.fetch).toHaveBeenCalledWith('/api/auth/session');
      expect(onExpired).toHaveBeenCalledTimes(1);

      cleanup();
    });

    it('calls onSessionExpired when response.status is 401 even if ok were true', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        status: 401,
      });
      const onExpired = vi.fn();

      const cleanup = createSessionChecker(onExpired, 1000);

      await vi.advanceTimersByTimeAsync(1000);
      expect(onExpired).toHaveBeenCalledTimes(1);

      cleanup();
    });

    it('logs error and does not throw when fetch rejects', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const netErr = new Error('Network failure');
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValue(netErr);
      const onExpired = vi.fn();

      const cleanup = createSessionChecker(onExpired, 1000);

      await vi.advanceTimersByTimeAsync(1000);
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Session check failed:',
        netErr,
      );
      expect(onExpired).not.toHaveBeenCalled();

      cleanup();
    });

    it('clears the interval when cleanup function is called', async () => {
      const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
      const onExpired = vi.fn();

      const cleanup = createSessionChecker(onExpired, 1000);
      cleanup();

      expect(clearIntervalSpy).toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(5000);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('auth() cookie session helper (next-auth.ts)', () => {
    it('returns null when SessionToken cookie is not present', async () => {
      mockGetCookie.mockReturnValueOnce(undefined);

      const session = await auth();

      expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
      expect(session).toBeNull();
    });

    it('returns null when SessionToken cookie value is empty', async () => {
      mockGetCookie.mockReturnValueOnce({ name: 'SessionToken', value: '' });

      const session = await auth();

      expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
      expect(session).toBeNull();
    });

    it('returns authenticated user session when SessionToken cookie has a non-empty value', async () => {
      mockGetCookie.mockReturnValueOnce({
        name: 'SessionToken',
        value: 'valid-session-token-123',
      });

      const session = await auth();

      expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
      expect(session).toEqual({
        user: {
          id: 'authenticated',
        },
      });
    });
  });
});
