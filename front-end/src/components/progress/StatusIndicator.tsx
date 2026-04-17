'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

// StatusIndicator component - Status display with visual feedback
// Requirements: 8.1, 8.2, 9.2

export type StatusType =
  | 'idle'
  | 'loading'
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'in_progress'
  | 'paused'
  | 'completed'
  | 'failed';

export interface StatusIndicatorProps {
  /** Current status */
  status: StatusType;
  /** Optional label to display */
  label?: string;
  /** Whether to show the status dot */
  showDot?: boolean;
  /** Size variant */
  size?: 'sm' | 'default' | 'lg';
  /** Optional className */
  className?: string;
}

const statusConfig: Record<
  StatusType,
  {
    label: string;
    dotClass: string;
    badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline';
  }
> = {
  idle: {
    label: 'Idle',
    dotClass: 'bg-muted-foreground',
    badgeVariant: 'secondary',
  },
  loading: {
    label: 'Loading',
    dotClass: 'bg-blue-500 animate-pulse',
    badgeVariant: 'default',
  },
  success: {
    label: 'Success',
    dotClass: 'bg-green-500',
    badgeVariant: 'default',
  },
  error: {
    label: 'Error',
    dotClass: 'bg-red-500',
    badgeVariant: 'destructive',
  },
  warning: {
    label: 'Warning',
    dotClass: 'bg-yellow-500',
    badgeVariant: 'outline',
  },
  info: {
    label: 'Info',
    dotClass: 'bg-blue-500',
    badgeVariant: 'secondary',
  },
  in_progress: {
    label: 'In Progress',
    dotClass: 'bg-blue-500 animate-pulse',
    badgeVariant: 'default',
  },
  paused: {
    label: 'Paused',
    dotClass: 'bg-yellow-500',
    badgeVariant: 'outline',
  },
  completed: {
    label: 'Completed',
    dotClass: 'bg-green-500',
    badgeVariant: 'default',
  },
  failed: {
    label: 'Failed',
    dotClass: 'bg-red-500',
    badgeVariant: 'destructive',
  },
};

const sizeClasses = {
  sm: {
    dot: 'h-2 w-2',
    text: 'text-xs',
    badge: 'text-xs px-2 py-0.5',
  },
  default: {
    dot: 'h-2.5 w-2.5',
    text: 'text-sm',
    badge: 'text-sm px-2.5 py-0.5',
  },
  lg: {
    dot: 'h-3 w-3',
    text: 'text-base',
    badge: 'text-base px-3 py-1',
  },
};

export function StatusIndicator({
  status,
  label,
  showDot = true,
  size = 'default',
  className,
}: StatusIndicatorProps) {
  const config = statusConfig[status];
  const sizeClass = sizeClasses[size];
  const displayLabel = label ?? config.label;

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      {showDot ? (
        <span
          className={cn('rounded-full', sizeClass.dot, config.dotClass)}
          aria-hidden="true"
        />
      ) : null}
      <span className={cn('font-medium', sizeClass.text)}>{displayLabel}</span>
    </div>
  );
}

export interface StatusBadgeProps {
  /** Current status */
  status: StatusType;
  /** Optional custom label */
  label?: string;
  /** Size variant */
  size?: 'sm' | 'default' | 'lg';
  /** Optional className */
  className?: string;
}

export function StatusBadge({
  status,
  label,
  size = 'default',
  className,
}: StatusBadgeProps) {
  const config = statusConfig[status];
  const sizeClass = sizeClasses[size];
  const displayLabel = label ?? config.label;

  return (
    <Badge
      variant={config.badgeVariant}
      className={cn(sizeClass.badge, className)}
    >
      <span
        className={cn(
          'mr-1.5 rounded-full',
          sizeClasses.sm.dot,
          config.dotClass,
        )}
        aria-hidden="true"
      />
      {displayLabel}
    </Badge>
  );
}

export interface OperationStatusProps {
  /** Current operation being performed */
  operation: string;
  /** Current status */
  status: StatusType;
  /** Optional estimated time remaining in seconds */
  estimatedTimeRemaining?: number;
  /** Optional className */
  className?: string;
}

export function OperationStatus({
  operation,
  status,
  estimatedTimeRemaining,
  className,
}: OperationStatusProps) {
  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return remainingSeconds > 0
      ? `${minutes}m ${remainingSeconds}s`
      : `${minutes}m`;
  };

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">{operation}</span>
        <StatusBadge status={status} size="sm" />
      </div>
      {estimatedTimeRemaining !== undefined && status === 'in_progress' && (
        <p className="text-xs text-muted-foreground">
          Estimated time remaining: {formatTime(estimatedTimeRemaining)}
        </p>
      )}
    </div>
  );
}
