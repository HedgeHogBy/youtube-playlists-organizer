'use client';

// Inline error message component
// Requirements: 1.7, 2.9, 8.5

import { AlertCircle, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  normalizeError,
  isRetryableError,
  getRetryDelay,
} from '@/lib/error-utils';
import { useEffect, useState } from 'react';

interface ErrorMessageProps {
  error: unknown;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Inline error message component with retry functionality
 */
export function ErrorMessage({
  error,
  onRetry,
  onDismiss,
  className = '',
}: ErrorMessageProps) {
  const appError = normalizeError(error);
  const retryable = isRetryableError(error);
  const retryDelay = getRetryDelay(error);
  const [countdown, setCountdown] = useState(retryDelay);

  useEffect(() => {
    if (retryDelay && countdown && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown, retryDelay]);

  return (
    <div
      className={`bg-red-50 border border-red-200 rounded-lg p-4 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-red-900 mb-1">Error</p>
          <p className="text-sm text-red-700">{appError.userMessage}</p>
          {retryDelay && countdown && countdown > 0 ? (
            <p className="text-xs text-red-600 mt-2">
              Retry available in {countdown} seconds...
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {retryable && onRetry ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRetry}
              disabled={countdown !== undefined && countdown > 0}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          ) : null}
          {onDismiss ? (
            <button
              onClick={onDismiss}
              className="text-red-400 hover:text-red-600 transition-colors"
              aria-label="Dismiss error"
            >
              <XCircle className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
