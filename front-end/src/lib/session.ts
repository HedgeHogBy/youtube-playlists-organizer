/**
 * Session management utilities
 * Requirements: 9.4
 * 
 * - Track session activity
 * - Handle session expiration gracefully
 * - Provide session status checks
 */

import { auth } from '@/lib/next-auth';
import type { YouTubeSession } from '@/lib/next-auth';

/**
 * Session status types
 */
export type SessionStatus = 
  | 'active'           // Session is valid and active
  | 'expired'          // Session has expired
  | 'refresh_error'    // Token refresh failed
  | 'unauthenticated'; // No session exists

/**
 * Session info returned by status checks
 */
export interface SessionInfo {
  status: SessionStatus;
  session: YouTubeSession | null;
  message?: string;
}

/**
 * Check the current session status
 * Requirement 9.4: Handle session expiration gracefully
 * 
 * @returns Session information including status and session object
 */
export async function getSessionStatus(): Promise<SessionInfo> {
  try {
    const session = await auth() as YouTubeSession | null;

    // No session exists
    if (!session?.user) {
      return {
        status: 'unauthenticated',
        session: null,
        message: 'No active session found',
      };
    }

    // Check for refresh errors
    if (session.error === 'RefreshAccessTokenError') {
      return {
        status: 'refresh_error',
        session,
        message: 'Session expired. Please sign in again.',
      };
    }

    // Check if access token is missing
    if (!session.accessToken) {
      return {
        status: 'expired',
        session,
        message: 'Access token is missing. Please sign in again.',
      };
    }

    // Session is active and valid
    return {
      status: 'active',
      session,
    };
  } catch (error) {
    console.error('Error checking session status:', error);
    return {
      status: 'unauthenticated',
      session: null,
      message: 'Failed to check session status',
    };
  }
}

/**
 * Check if the session is valid and active
 * 
 * @returns True if session is active, false otherwise
 */
export async function isSessionActive(): Promise<boolean> {
  const { status } = await getSessionStatus();
  return status === 'active';
}

/**
 * Get the access token from the current session
 * Returns null if session is invalid or token is missing
 * 
 * @returns Access token or null
 */
export async function getAccessToken(): Promise<string | null> {
  const { status, session } = await getSessionStatus();
  
  if (status !== 'active' || !session?.accessToken) {
    return null;
  }
  
  return session.accessToken;
}

/**
 * Session activity tracker for client-side
 * Requirement 9.4: Maintain session state during idle periods
 */
export class SessionActivityTracker {
  private lastActivityTime: number;
  private activityCheckInterval: NodeJS.Timeout | null = null;
  private readonly IDLE_TIMEOUT = 30 * 60 * 1000; // 30 minutes
  private readonly CHECK_INTERVAL = 60 * 1000; // Check every minute
  private onSessionExpired?: () => void;

  constructor(onSessionExpired?: () => void) {
    this.lastActivityTime = Date.now();
    this.onSessionExpired = onSessionExpired;
  }

  /**
   * Start tracking user activity
   */
  start(): void {
    // Update activity time on user interactions
    if (typeof window !== 'undefined') {
      const updateActivity = () => {
        this.lastActivityTime = Date.now();
      };

      window.addEventListener('mousedown', updateActivity);
      window.addEventListener('keydown', updateActivity);
      window.addEventListener('scroll', updateActivity);
      window.addEventListener('touchstart', updateActivity);

      // Periodically check for idle timeout
      this.activityCheckInterval = setInterval(() => {
        this.checkIdleTimeout();
      }, this.CHECK_INTERVAL);
    }
  }

  /**
   * Stop tracking user activity
   */
  stop(): void {
    if (this.activityCheckInterval) {
      clearInterval(this.activityCheckInterval);
      this.activityCheckInterval = null;
    }

    if (typeof window !== 'undefined') {
      const updateActivity = () => {
        this.lastActivityTime = Date.now();
      };

      window.removeEventListener('mousedown', updateActivity);
      window.removeEventListener('keydown', updateActivity);
      window.removeEventListener('scroll', updateActivity);
      window.removeEventListener('touchstart', updateActivity);
    }
  }

  /**
   * Check if the session has been idle for too long
   */
  private checkIdleTimeout(): void {
    const idleTime = Date.now() - this.lastActivityTime;

    if (idleTime > this.IDLE_TIMEOUT) {
      console.warn('Session idle timeout reached');
      this.onSessionExpired?.();
    }
  }

  /**
   * Get the time since last activity in milliseconds
   */
  getIdleTime(): number {
    return Date.now() - this.lastActivityTime;
  }

  /**
   * Reset the activity timer
   */
  resetActivity(): void {
    this.lastActivityTime = Date.now();
  }
}

/**
 * Client-side hook to check session status periodically
 * This should be used in a React component
 */
export function createSessionChecker(
  onSessionExpired: () => void,
  checkInterval = 5 * 60 * 1000 // Check every 5 minutes
): () => void {
  let intervalId: NodeJS.Timeout;

  if (typeof window !== 'undefined') {
    intervalId = setInterval(async () => {
      try {
        const response = await fetch('/api/auth/session');
        
        if (!response.ok || response.status === 401) {
          onSessionExpired();
        }
      } catch (error) {
        console.error('Session check failed:', error);
      }
    }, checkInterval);
  }

  // Return cleanup function
  return () => {
    if (intervalId) {
      clearInterval(intervalId);
    }
  };
}
