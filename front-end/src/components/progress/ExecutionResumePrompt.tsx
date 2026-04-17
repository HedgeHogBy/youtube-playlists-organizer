'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { StatusBadge } from './StatusIndicator';
import { ProgressBar } from './ProgressBar';
import type { ExecutionState } from '@/lib/types';
import {
  getExecutionProgress,
  getCompletedOperationsCount,
  getRemainingOperationsCount,
} from '@/lib/execution';

/**
 * ExecutionResumePrompt component
 * Shows resume option when execution state exists
 * Requirements: 11.6 - Display progress from last successful operation
 */

export interface ExecutionResumePromptProps {
  /** The execution state to display */
  executionState: ExecutionState;
  /** Callback when user clicks Resume */
  onResume: () => void;
  /** Callback when user clicks Start Over */
  onStartOver?: () => void;
  /** Whether the resume action is currently loading */
  isResuming?: boolean;
  /** Optional className */
  className?: string;
}

export function ExecutionResumePrompt({
  executionState,
  onResume,
  onStartOver,
  isResuming = false,
  className,
}: ExecutionResumePromptProps) {
  const progress = getExecutionProgress(executionState);
  const completed = getCompletedOperationsCount(executionState);
  const remaining = getRemainingOperationsCount(executionState);
  const total = completed + remaining;

  // Determine status display
  const statusType =
    executionState.status === 'paused' ? 'paused' : 'in_progress';
  const statusLabel =
    executionState.status === 'paused' ? 'Paused' : 'In Progress';

  return (
    <Card
      className={cn(
        'border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-950/20',
        className,
      )}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">Resume Previous Execution</CardTitle>
            <CardDescription>
              You have an incomplete execution that can be resumed
            </CardDescription>
          </div>
          <StatusBadge status={statusType} label={statusLabel} />
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Progress overview */}
        <div className="space-y-2">
          <ProgressBar
            value={progress}
            label="Overall Progress"
            current={completed}
            total={total}
            showPercentage
            size="default"
          />
        </div>

        {/* Execution details */}
        <div className="grid grid-cols-2 gap-4 rounded-lg bg-background/50 p-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Completed Operations
            </p>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">
              {completed}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Remaining Operations
            </p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {remaining}
            </p>
          </div>
        </div>

        {/* Last successful operation info */}
        {executionState.completedOperations.length > 0 && (
          <div className="rounded-lg border bg-background/50 p-3">
            <p className="text-xs font-medium text-muted-foreground mb-1">
              Last Successful Operation
            </p>
            <p className="text-sm">
              {formatOperationType(
                executionState.completedOperations[
                  executionState.completedOperations.length - 1
                ].type,
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {new Date(
                executionState.completedOperations[
                  executionState.completedOperations.length - 1
                ].timestamp,
              ).toLocaleString()}
            </p>
          </div>
        )}

        {/* Next operation preview */}
        {executionState.pendingOperations.length > 0 && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20 p-3">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-300 mb-1">
              Next Operation
            </p>
            <p className="text-sm text-blue-900 dark:text-blue-100">
              {formatOperationType(executionState.pendingOperations[0].type)}
            </p>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex gap-2">
        <Button
          onClick={onResume}
          disabled={isResuming}
          className="flex-1"
          size="lg"
        >
          {isResuming ? 'Resuming...' : 'Resume Execution'}
        </Button>
        {onStartOver ? (
          <Button
            onClick={onStartOver}
            variant="outline"
            disabled={isResuming}
            size="lg"
          >
            Start Over
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}

/**
 * Formats operation type for display
 */
function formatOperationType(type: string): string {
  switch (type) {
    case 'create_playlist':
      return 'Create Playlist';
    case 'add_video':
      return 'Add Video to Playlist';
    case 'remove_video':
      return 'Remove Video from Playlist';
    default:
      return type;
  }
}

/**
 * Compact version of the resume prompt for inline display
 */
export interface ExecutionResumeBannerProps {
  /** The execution state to display */
  executionState: ExecutionState;
  /** Callback when user clicks Resume */
  onResume: () => void;
  /** Callback when user clicks Dismiss */
  onDismiss?: () => void;
  /** Whether the resume action is currently loading */
  isResuming?: boolean;
  /** Optional className */
  className?: string;
}

export function ExecutionResumeBanner({
  executionState,
  onResume,
  onDismiss,
  isResuming = false,
  className,
}: ExecutionResumeBannerProps) {
  const progress = getExecutionProgress(executionState);
  const completed = getCompletedOperationsCount(executionState);
  const remaining = getRemainingOperationsCount(executionState);

  return (
    <div
      className={cn(
        'flex items-center gap-4 rounded-lg border border-yellow-500/50 bg-yellow-50 p-4 dark:bg-yellow-950/20',
        className,
      )}
    >
      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <StatusBadge
            status={
              executionState.status === 'paused' ? 'paused' : 'in_progress'
            }
            size="sm"
          />
          <p className="text-sm font-medium">
            Resume previous execution ({completed} of {completed + remaining}{' '}
            operations completed)
          </p>
        </div>
        <ProgressBar value={progress} size="sm" showPercentage={false} />
      </div>
      <div className="flex gap-2">
        <Button onClick={onResume} disabled={isResuming} size="sm">
          {isResuming ? 'Resuming...' : 'Resume'}
        </Button>
        {onDismiss ? (
          <Button
            onClick={onDismiss}
            variant="ghost"
            size="sm"
            disabled={isResuming}
          >
            Dismiss
          </Button>
        ) : null}
      </div>
    </div>
  );
}
