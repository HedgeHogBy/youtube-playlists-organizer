'use client';

// ConnectButton component - YouTube OAuth connection
// Requirements: 1.1, 1.7

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

/**
 * YouTube icon SVG component
 */
function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

/**
 * Loading spinner component
 */
function LoadingSpinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn('animate-spin', className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

/**
 * Props for ConnectButton component
 */
export interface ConnectButtonProps {
  /** Optional callback when connection starts */
  onConnectStart?: () => void;
  /** Optional callback when connection succeeds (redirect happens) */
  onConnectSuccess?: () => void;
  /** Optional callback when connection fails */
  onConnectError?: (error: string) => void;
  /** Optional custom class name */
  className?: string;
  /** Optional custom button text */
  buttonText?: string;
  /** Optional size variant */
  size?: 'default' | 'sm' | 'lg';
  /** Whether to show the YouTube icon */
  showIcon?: boolean;
}

/**
 * Error state for the connect button
 */
interface ConnectError {
  message: string;
  retryable: boolean;
}

/**
 * ConnectButton component for initiating YouTube OAuth flow
 * 
 * Requirements:
 * - 1.1: Initiate YouTube OAuth 2.0 authorization flow
 * - 1.7: Display user-friendly error messages with retry options
 */
export function ConnectButton({
  onConnectStart,
  onConnectSuccess,
  onConnectError,
  className,
  buttonText = 'Connect with YouTube',
  size = 'default',
  showIcon = true,
}: ConnectButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ConnectError | null>(null);

  /**
   * Initiates the OAuth flow by calling the API and redirecting to YouTube
   */
  const handleConnect = useCallback(async () => {
    // Clear any previous error
    setError(null);
    setIsLoading(true);
    onConnectStart?.();

    try {
      // Call the OAuth initiation API
      const response = await fetch('/api/auth/youtube', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        // Handle API error response
        const errorMessage = data.message || 'Failed to initiate connection';
        const isRetryable = response.status >= 500 || response.status === 429;
        
        setError({
          message: errorMessage,
          retryable: isRetryable,
        });
        onConnectError?.(errorMessage);
        return;
      }

      // Success - redirect to YouTube OAuth
      if (data.authUrl) {
        onConnectSuccess?.();
        // Redirect to YouTube authorization page
        window.location.href = data.authUrl;
      } else {
        throw new Error('No authorization URL received');
      }
    } catch (err) {
      // Handle network or unexpected errors
      const errorMessage = err instanceof Error 
        ? err.message 
        : 'Unable to connect. Please check your internet connection and try again.';
      
      setError({
        message: errorMessage,
        retryable: true,
      });
      onConnectError?.(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [onConnectStart, onConnectSuccess, onConnectError]);

  /**
   * Clears the error state
   */
  const handleDismissError = useCallback(() => {
    setError(null);
  }, []);

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <Button
        onClick={handleConnect}
        disabled={isLoading}
        size={size}
        className={cn(
          'bg-red-600 hover:bg-red-700 text-white',
          'transition-all duration-200',
          isLoading && 'cursor-not-allowed'
        )}
        aria-busy={isLoading}
        aria-describedby={error ? 'connect-error' : undefined}
      >
        {isLoading ? (
          <>
            <LoadingSpinner className="h-4 w-4" />
            <span>Connecting...</span>
          </>
        ) : (
          <>
            {showIcon === true && <YouTubeIcon className="h-5 w-5" />}
            <span>{buttonText}</span>
          </>
        )}
      </Button>

      {/* Error display with retry option */}
      {error !== null && (
        <div
          id="connect-error"
          role="alert"
          className={cn(
            'flex flex-col items-center gap-2 p-3 rounded-md',
            'bg-destructive/10 text-destructive text-sm',
            'max-w-sm text-center'
          )}
        >
          <p>{error.message}</p>
          <div className="flex gap-2">
            {error.retryable === true && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleConnect}
                disabled={isLoading}
              >
                Try Again
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismissError}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ConnectButton;
