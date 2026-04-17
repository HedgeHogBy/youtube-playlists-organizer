'use client';

// Rate Limit Handler Component
// Requirements: 7.4, 8.4 - Display wait time and automatically retry when rate limited

import { useState, useCallback } from 'react';
import { RateLimitNotification } from '@/components/progress';
import type { AppError } from '@/lib/types';
import { ErrorCodes } from '@/lib/types';

export interface RateLimitHandlerProps {
  /** The error that triggered rate limiting */
  error: AppError | null;
  /** Callback to retry the operation */
  onRetry: () => void | Promise<void>;
  /** Callback when rate limit is cleared */
  onClear?: () => void;
}

/**
 * Handles rate limit errors with automatic retry
 * Requirements: 7.4, 8.4
 *
 * Features:
 * - Detects rate limit errors
 * - Displays countdown timer
 * - Automatically retries when countdown completes
 * - Clears error state after retry
 */
export function RateLimitHandler({
  error,
  onRetry,
  onClear,
}: RateLimitHandlerProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleCountdownComplete = useCallback(async () => {
    setIsRetrying(true);
    try {
      await onRetry();
      onClear?.();
    } catch (err) {
      // Error will be handled by parent component
      console.error('Retry failed:', err);
    } finally {
      setIsRetrying(false);
    }
  }, [onRetry, onClear]);

  // Only show for rate limit errors
  if (!error || error.code !== ErrorCodes.YOUTUBE_RATE_LIMIT) {
    return null;
  }

  // If already retrying, don't show the notification
  if (isRetrying) {
    return null;
  }

  const waitTime = error.retryAfter || 60;

  return (
    <RateLimitNotification
      waitTimeSeconds={waitTime}
      onCountdownComplete={handleCountdownComplete}
      message={error.userMessage}
    />
  );
}

/**
 * Hook for handling rate limit errors
 * Requirements: 7.4, 8.4
 *
 * Usage:
 * ```tsx
 * const { error, setError, RateLimitDisplay } = useRateLimitHandler(retryOperation);
 *
 * // In your component:
 * <RateLimitDisplay />
 * ```
 */
export function useRateLimitHandler(onRetry: () => void | Promise<void>) {
  const [error, setError] = useState<AppError | null>(null);

  const RateLimitDisplay = useCallback(() => {
    return (
      <RateLimitHandler
        error={error}
        onRetry={onRetry}
        onClear={() => setError(null)}
      />
    );
  }, [error, onRetry]);

  return {
    error,
    setError,
    RateLimitDisplay,
  };
}
