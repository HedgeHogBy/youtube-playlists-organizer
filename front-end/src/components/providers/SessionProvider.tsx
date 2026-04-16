'use client';

/**
 * Session Provider for client-side session management
 * Requirements: 9.4
 * 
 * - Maintain session state during idle periods
 * - Handle session expiration gracefully
 * - Track user activity
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { SessionActivityTracker } from '@/lib/session';
import { useAppStore } from '@/store/useAppStore';

/**
 * Session context type
 */
interface SessionContextType {
  isActive: boolean;
  lastActivity: number;
  resetActivity: () => void;
}

/**
 * Session context
 */
const SessionContext = React.createContext<SessionContextType | null>(null);

/**
 * Props for SessionProvider
 */
interface SessionProviderProps {
  children: React.ReactNode;
  /** Whether to enable activity tracking (default: true) */
  enableActivityTracking?: boolean;
  /** Idle timeout in milliseconds (default: 30 minutes) */
  idleTimeout?: number;
}

/**
 * SessionProvider component
 * Manages session persistence and activity tracking
 * 
 * Requirement 9.4: Maintain session state during idle periods
 */
export function SessionProvider({
  children,
  enableActivityTracking = true,
  idleTimeout: _idleTimeout = 30 * 60 * 1000, // 30 minutes (unused but kept for API compatibility)
}: SessionProviderProps) {
  const router = useRouter();
  const logout = useAppStore((state) => state.logout);
  const reset = useAppStore((state) => state.reset);
  
  const [isActive, setIsActive] = React.useState(true);
  const [lastActivity, setLastActivity] = React.useState(Date.now());
  const trackerRef = React.useRef<SessionActivityTracker | null>(null);

  /**
   * Handle session expiration
   * Requirement 9.4: Handle session expiration gracefully
   */
  const handleSessionExpired = React.useCallback(() => {
    console.warn('Session expired due to inactivity');
    setIsActive(false);
    
    // Clear local state
    logout();
    reset();
    
    // Redirect to landing page with message
    router.push('/?session_expired=true');
  }, [logout, reset, router]);

  /**
   * Reset activity timer
   */
  const resetActivity = React.useCallback(() => {
    setLastActivity(Date.now());
    trackerRef.current?.resetActivity();
  }, []);

  /**
   * Initialize activity tracker
   */
  React.useEffect(() => {
    if (!enableActivityTracking) {
      return;
    }

    // Create and start activity tracker
    trackerRef.current = new SessionActivityTracker(handleSessionExpired);
    trackerRef.current.start();

    // Cleanup on unmount
    return () => {
      trackerRef.current?.stop();
    };
  }, [enableActivityTracking, handleSessionExpired]);

  /**
   * Periodically check session status with the server
   */
  React.useEffect(() => {
    const checkInterval = 5 * 60 * 1000; // Check every 5 minutes

    const intervalId = setInterval(async () => {
      try {
        const response = await fetch('/api/auth/session');
        
        if (!response.ok || response.status === 401) {
          handleSessionExpired();
        }
      } catch (error) {
        console.error('Session check failed:', error);
      }
    }, checkInterval);

    return () => {
      clearInterval(intervalId);
    };
  }, [handleSessionExpired]);

  /**
   * Update last activity time periodically
   */
  React.useEffect(() => {
    const updateInterval = setInterval(() => {
      if (trackerRef.current) {
        setLastActivity(Date.now() - trackerRef.current.getIdleTime());
      }
    }, 60 * 1000); // Update every minute

    return () => {
      clearInterval(updateInterval);
    };
  }, []);

  const contextValue = React.useMemo(
    () => ({
      isActive,
      lastActivity,
      resetActivity,
    }),
    [isActive, lastActivity, resetActivity]
  );

  return (
    <SessionContext.Provider value={contextValue}>
      {children}
    </SessionContext.Provider>
  );
}

/**
 * Hook to access session context
 */
export function useSession() {
  const context = React.useContext(SessionContext);
  
  if (!context) {
    throw new Error('useSession must be used within SessionProvider');
  }
  
  return context;
}

/**
 * Hook to check if session is active
 */
export function useIsSessionActive() {
  const context = React.useContext(SessionContext);
  return context?.isActive ?? true;
}

/**
 * Hook to get last activity time
 */
export function useLastActivity() {
  const context = React.useContext(SessionContext);
  return context?.lastActivity ?? Date.now();
}
