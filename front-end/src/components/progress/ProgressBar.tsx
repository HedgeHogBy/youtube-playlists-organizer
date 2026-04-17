'use client';

import * as React from 'react';
import { Progress } from '@/components/ui/Progress';
import { cn } from '@/lib/utils';

// ProgressBar component - Progress indicator with label and status
// Requirements: 8.1, 9.2

export interface ProgressBarProps {
  /** Current progress value (0-100) */
  value: number;
  /** Optional label to display above the progress bar */
  label?: string;
  /** Whether to show the percentage text */
  showPercentage?: boolean;
  /** Optional current item being processed */
  currentItem?: string;
  /** Optional total items count */
  total?: number;
  /** Optional current item index */
  current?: number;
  /** Size variant */
  size?: 'sm' | 'default' | 'lg';
  /** Optional className */
  className?: string;
}

const sizeClasses = {
  sm: 'h-2',
  default: 'h-4',
  lg: 'h-6',
};

export function ProgressBar({
  value,
  label,
  showPercentage = true,
  currentItem,
  total,
  current,
  size = 'default',
  className,
}: ProgressBarProps) {
  // Clamp value between 0 and 100
  const clampedValue = Math.min(100, Math.max(0, value));

  return (
    <div className={cn('w-full space-y-2', className)}>
      {/* Header with label and percentage */}
      {label ||
      showPercentage ||
      (total !== undefined && current !== undefined) ? (
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-foreground">{label}</span>
          <div className="flex items-center gap-2 text-muted-foreground">
            {total !== undefined && current !== undefined && (
              <span>
                {current} / {total}
              </span>
            )}
            {showPercentage ? (
              <span className="min-w-[3rem] text-right">
                {Math.round(clampedValue)}%
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Progress bar */}
      <Progress value={clampedValue} className={cn(sizeClasses[size])} />

      {/* Current item indicator */}
      {currentItem ? (
        <p className="text-xs text-muted-foreground truncate">
          Processing: {currentItem}
        </p>
      ) : null}
    </div>
  );
}

export interface MultiStepProgressProps {
  /** Array of step labels */
  steps: string[];
  /** Current step index (0-based) */
  currentStep: number;
  /** Optional className */
  className?: string;
}

export function MultiStepProgress({
  steps,
  currentStep,
  className,
}: MultiStepProgressProps) {
  const progress =
    steps.length > 1
      ? (currentStep / (steps.length - 1)) * 100
      : currentStep > 0
        ? 100
        : 0;

  return (
    <div className={cn('w-full space-y-4', className)}>
      {/* Step indicators */}
      <div className="flex justify-between">
        {steps.map((step, index) => (
          <div
            key={step}
            className={cn(
              'flex flex-col items-center gap-1',
              index <= currentStep ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors',
                index < currentStep
                  ? 'border-primary bg-primary text-primary-foreground'
                  : index === currentStep
                    ? 'border-primary bg-background text-primary'
                    : 'border-muted bg-background text-muted-foreground',
              )}
            >
              {index < currentStep ? '✓' : index + 1}
            </div>
            <span className="text-xs font-medium hidden sm:block">{step}</span>
          </div>
        ))}
      </div>

      {/* Progress bar connecting steps */}
      <Progress value={progress} className="h-2" />
    </div>
  );
}
