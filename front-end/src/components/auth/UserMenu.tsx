'use client';

// UserMenu component - User profile and disconnect
// Requirements: 1.5, 1.6

import { useState, useCallback } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Button } from '@/components/ui/Button';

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
 * Log out icon component
 */
function LogOutIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

/**
 * Props for UserMenu component
 */
export interface UserMenuProps {
  /** Optional callback when disconnect starts */
  onDisconnectStart?: () => void;
  /** Optional callback when disconnect succeeds */
  onDisconnectSuccess?: () => void;
  /** Optional callback when disconnect fails */
  onDisconnectError?: (error: string) => void;
  /** Optional custom class name */
  className?: string;
}

/**
 * Error state for disconnect operation
 */
interface DisconnectError {
  message: string;
}

/**
 * UserMenu component for displaying user profile and disconnect option
 *
 * Requirements:
 * - 1.5: Display user's YouTube profile picture and channel name
 * - 1.6: Implement "Disconnect Account" functionality
 */
export function UserMenu({
  onDisconnectStart,
  onDisconnectSuccess,
  onDisconnectError,
  className,
}: UserMenuProps) {
  const user = useAppStore((state) => state.user);
  const reset = useAppStore((state) => state.reset);
  const logout = useAppStore((state) => state.logout);

  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState<DisconnectError | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  /**
   * Handles the disconnect account action
   * Requirement 1.6: Revoke OAuth tokens and clear credentials
   */
  const handleDisconnect = useCallback(async () => {
    setError(null);
    setIsDisconnecting(true);
    onDisconnectStart?.();

    try {
      const response = await fetch('/api/auth/disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMessage = data.message || 'Failed to disconnect account';
        setError({ message: errorMessage });
        onDisconnectError?.(errorMessage);
        return;
      }

      // Clear local state
      logout();
      reset();

      onDisconnectSuccess?.();

      // Close the dropdown
      setIsOpen(false);

      // Redirect to landing page
      window.location.href = '/';
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Unable to disconnect. Please try again.';

      setError({ message: errorMessage });
      onDisconnectError?.(errorMessage);
    } finally {
      setIsDisconnecting(false);
    }
  }, [
    onDisconnectStart,
    onDisconnectSuccess,
    onDisconnectError,
    logout,
    reset,
  ]);

  // Don't render if no user is authenticated
  if (!user) {
    return null;
  }

  return (
    <div className={cn('relative', className)}>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex items-center gap-2 px-2 py-1 h-auto"
            aria-label={`User menu for ${user.channelName}`}
          >
            {/* Profile Picture - Requirement 1.5 */}
            {!imageError ? (
              // eslint-disable-next-line @next/next/no-img-element -- External user profile images from YouTube
              <img
                src={user.profilePicture}
                alt={`${user.channelName}'s profile picture`}
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div
                className="flex h-8 w-8 rounded-full bg-primary text-primary-foreground items-center justify-center text-sm font-medium"
                aria-hidden="true"
              >
                {user.channelName.charAt(0).toUpperCase()}
              </div>
            )}
            {/* Channel Name - Requirement 1.5 */}
            <span className="text-sm font-medium hidden sm:inline-block max-w-[150px] truncate">
              {user.channelName}
            </span>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">
                {user.channelName}
              </p>
              <p className="text-xs leading-none text-muted-foreground">
                YouTube Channel
              </p>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          {/* Error display */}
          {error !== null && (
            <>
              <div
                role="alert"
                className="px-2 py-1.5 text-xs text-destructive bg-destructive/10 rounded-sm mx-1"
              >
                {error.message}
              </div>
              <DropdownMenuSeparator />
            </>
          )}

          {/* Disconnect Account - Requirement 1.6 */}
          <DropdownMenuItem
            onClick={handleDisconnect}
            disabled={isDisconnecting}
            className={cn(
              'cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10',
              isDisconnecting && 'opacity-50 cursor-not-allowed',
            )}
          >
            {isDisconnecting ? (
              <>
                <LoadingSpinner className="h-4 w-4" />
                <span>Disconnecting...</span>
              </>
            ) : (
              <>
                <LogOutIcon className="h-4 w-4" />
                <span>Disconnect Account</span>
              </>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default UserMenu;
