'use client';

// Full-page error display component
// Requirements: 1.7, 2.9, 8.5

import { AlertCircle, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { normalizeError, isRetryableError } from '@/lib/error-utils';

interface ErrorPageProps {
  error: unknown;
  onRetry?: () => void;
  showHomeButton?: boolean;
}

/**
 * Full-page error display with retry and navigation options
 */
export function ErrorPage({
  error,
  onRetry,
  showHomeButton = true,
}: ErrorPageProps) {
  const appError = normalizeError(error);
  const retryable = isRetryableError(error);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Something went wrong
        </h1>

        <p className="text-gray-700 mb-6">{appError.userMessage}</p>

        {process.env.NODE_ENV === 'development' && (
          <details className="mb-6 text-left">
            <summary className="text-sm text-gray-500 cursor-pointer hover:text-gray-700 mb-2">
              Technical details
            </summary>
            <div className="bg-gray-50 rounded p-3 text-xs text-gray-600 font-mono overflow-auto max-h-40">
              <div className="mb-2">
                <strong>Code:</strong> {appError.code}
              </div>
              <div>
                <strong>Message:</strong> {appError.message}
              </div>
            </div>
          </details>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {retryable && onRetry ? (
            <Button onClick={onRetry} className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              Try Again
            </Button>
          ) : null}
          {showHomeButton ? (
            <Button
              variant="outline"
              onClick={() => (window.location.href = '/')}
              className="flex items-center gap-2"
            >
              <Home className="w-4 h-4" />
              Go to Home
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
