// Tests for SessionProvider and session hooks
// Requirements: 9.4

import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, renderHook } from '@testing-library/react';
import {
  SessionProvider,
  useSession,
  useIsSessionActive,
  useLastActivity,
} from './SessionProvider';

const mockPush = vi.fn();
const mockRouter = {
  push: mockPush,
};
vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

const mockLogout = vi.fn();
const mockReset = vi.fn();
vi.mock('@/store/useAppStore', () => ({
  useAppStore: (
    selector: (state: { logout: () => void; reset: () => void }) => unknown,
  ) =>
    selector({
      logout: mockLogout,
      reset: mockReset,
    }),
}));

const mockTrackerStart = vi.fn();
const mockTrackerStop = vi.fn();
const mockTrackerResetActivity = vi.fn();
const mockTrackerGetIdleTime = vi.fn(() => 0);
let capturedOnSessionExpired: (() => void) | undefined;

vi.mock('@/lib/session', () => ({
  SessionActivityTracker: vi.fn().mockImplementation(function (
    this: {
      start: () => void;
      stop: () => void;
      resetActivity: () => void;
      getIdleTime: () => number;
    },
    onExpired?: () => void,
  ) {
    capturedOnSessionExpired = onExpired;
    this.start = mockTrackerStart;
    this.stop = mockTrackerStop;
    this.resetActivity = mockTrackerResetActivity;
    this.getIdleTime = mockTrackerGetIdleTime;
  }),
}));

describe('SessionProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    capturedOnSessionExpired = undefined;
    mockTrackerGetIdleTime.mockReturnValue(0);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('initializes with active session, starts tracker by default, and stops tracker on unmount', () => {
    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');

    function Consumer() {
      const { isActive, lastActivity } = useSession();
      const activeHook = useIsSessionActive();
      const lastActivityHook = useLastActivity();
      return (
        <div>
          <span data-testid="is-active">{String(isActive)}</span>
          <span data-testid="active-hook">{String(activeHook)}</span>
          <span data-testid="last-activity">{lastActivity}</span>
          <span data-testid="last-activity-hook">{lastActivityHook}</span>
        </div>
      );
    }

    const { unmount } = render(
      <SessionProvider>
        <Consumer />
      </SessionProvider>,
    );

    expect(mockTrackerStart).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('is-active').textContent).toBe('true');
    expect(screen.getByTestId('active-hook').textContent).toBe('true');
    expect(screen.getByTestId('last-activity').textContent).toBe(
      String(Date.now()),
    );
    expect(screen.getByTestId('last-activity-hook').textContent).toBe(
      String(Date.now()),
    );

    unmount();
    expect(mockTrackerStop).toHaveBeenCalledTimes(1);
    expect(clearIntervalSpy).toHaveBeenCalledTimes(2);
  });

  it('does not start SessionActivityTracker when enableActivityTracking is false', () => {
    render(
      <SessionProvider enableActivityTracking={false}>
        <div>Child</div>
      </SessionProvider>,
    );

    expect(mockTrackerStart).not.toHaveBeenCalled();
    expect(capturedOnSessionExpired).toBeUndefined();
  });

  it('handles session expiration via activity tracker callback', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    function Consumer() {
      const { isActive } = useSession();
      const activeHook = useIsSessionActive();
      return (
        <div>
          <span data-testid="is-active">{String(isActive)}</span>
          <span data-testid="active-hook">{String(activeHook)}</span>
        </div>
      );
    }

    render(
      <SessionProvider>
        <Consumer />
      </SessionProvider>,
    );

    expect(capturedOnSessionExpired).toBeDefined();

    act(() => {
      capturedOnSessionExpired!();
    });

    expect(warnSpy).toHaveBeenCalledWith('Session expired due to inactivity');
    expect(screen.getByTestId('is-active').textContent).toBe('false');
    expect(screen.getByTestId('active-hook').textContent).toBe('false');
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/?session_expired=true');
  });

  it('resets activity timestamp and calls tracker.resetActivity()', () => {
    let sessionCtx!: ReturnType<typeof useSession>;

    function Consumer() {
      sessionCtx = useSession();
      return (
        <span data-testid="last-activity">{sessionCtx.lastActivity}</span>
      );
    }

    render(
      <SessionProvider>
        <Consumer />
      </SessionProvider>,
    );

    const initialTime = Date.now();
    expect(screen.getByTestId('last-activity').textContent).toBe(
      String(initialTime),
    );

    vi.setSystemTime(initialTime + 25000);

    act(() => {
      sessionCtx.resetActivity();
    });

    expect(mockTrackerResetActivity).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('last-activity').textContent).toBe(
      String(initialTime + 25000),
    );
  });

  it('updates lastActivity every 60 seconds using Date.now() - tracker.getIdleTime()', () => {
    mockTrackerGetIdleTime.mockReturnValue(12345);

    function Consumer() {
      const lastActivity = useLastActivity();
      return <span data-testid="last-activity">{lastActivity}</span>;
    }

    render(
      <SessionProvider>
        <Consumer />
      </SessionProvider>,
    );

    const startTime = Date.now();

    // Advance 59,999ms -> interval has not fired yet
    act(() => {
      vi.advanceTimersByTime(60 * 1000 - 1);
    });
    expect(screen.getByTestId('last-activity').textContent).toBe(
      String(startTime),
    );

    // Advance 1ms to hit 60,000ms
    act(() => {
      vi.advanceTimersByTime(1);
    });

    const expectedLastActivity = Date.now() - 12345;
    expect(screen.getByTestId('last-activity').textContent).toBe(
      String(expectedLastActivity),
    );
  });

  it('checks /api/auth/session every 5 minutes and expires session when !response.ok or status === 401', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(
      <SessionProvider>
        <div>Session Child</div>
      </SessionProvider>,
    );

    // Advance to just before 5 minutes -> fetch should not be called yet
    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000 - 1);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // 1. Healthy session: ok=true, status=200
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200 });
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/session');
    expect(mockLogout).not.toHaveBeenCalled();

    // 2. Non-ok response (ok=false, status=500) -> expires session
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(warnSpy).toHaveBeenCalledWith('Session expired due to inactivity');
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/?session_expired=true');

    // 3. Status 401 even if ok=true -> expires session
    fetchMock.mockResolvedValueOnce({ ok: true, status: 401 });
    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(mockLogout).toHaveBeenCalledTimes(2);
  });

  it('logs error without expiring session when /api/auth/session fetch throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const netError = new Error('Network down');
    const fetchMock = vi.fn().mockRejectedValueOnce(netError);
    vi.stubGlobal('fetch', fetchMock);

    render(
      <SessionProvider>
        <div>Session Child</div>
      </SessionProvider>,
    );

    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });

    expect(errorSpy).toHaveBeenCalledWith('Session check failed:', netError);
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('throws when useSession is used outside SessionProvider and provides fallback defaults for useIsSessionActive and useLastActivity', () => {
    expect(() => renderHook(() => useSession())).toThrow(
      'useSession must be used within SessionProvider',
    );

    const { result: activeResult } = renderHook(() => useIsSessionActive());
    expect(activeResult.current).toBe(true);

    const now = Date.now();
    const { result: lastActivityResult } = renderHook(() => useLastActivity());
    expect(lastActivityResult.current).toBe(now);
  });
});
