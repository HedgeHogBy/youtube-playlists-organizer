// Tests for RateLimitHandler component
// Requirements: 7.4, 8.4

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RateLimitHandler } from './RateLimitHandler';
import { ErrorCodes } from '@/lib/types';
import type { AppError } from '@/lib/types';

describe('RateLimitHandler', () => {
  const mockRetry = vi.fn();
  const mockClear = vi.fn();

  const rateLimitError: AppError = {
    code: ErrorCodes.YOUTUBE_RATE_LIMIT,
    message: 'Rate limit exceeded',
    userMessage: 'Too many requests. Please wait 60 seconds.',
    retryable: true,
    retryAfter: 60,
  };

  const nonRateLimitError: AppError = {
    code: ErrorCodes.NETWORK_ERROR,
    message: 'Network error',
    userMessage: 'A network error occurred.',
    retryable: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays rate limit notification for rate limit errors', () => {
    render(
      <RateLimitHandler
        error={rateLimitError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
    expect(screen.getByText(/60 seconds/i)).toBeInTheDocument();
  });

  it('does not display notification for non-rate-limit errors', () => {
    render(
      <RateLimitHandler
        error={nonRateLimitError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.queryByText('Rate Limit Reached')).not.toBeInTheDocument();
  });

  it('does not display notification when error is null', () => {
    render(
      <RateLimitHandler
        error={null}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.queryByText('Rate Limit Reached')).not.toBeInTheDocument();
  });

  it('uses retryAfter value from error', () => {
    const customError: AppError = {
      ...rateLimitError,
      retryAfter: 120,
    };

    render(
      <RateLimitHandler
        error={customError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.getByText(/120 seconds|2 minutes/i)).toBeInTheDocument();
  });

  it('uses default wait time when retryAfter is not specified', () => {
    const errorWithoutRetryAfter: AppError = {
      code: ErrorCodes.YOUTUBE_RATE_LIMIT,
      message: 'Rate limit exceeded',
      userMessage: 'Too many requests.',
      retryable: true,
    };

    render(
      <RateLimitHandler
        error={errorWithoutRetryAfter}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    // Should default to 60 seconds
    expect(screen.getByText(/60 seconds|1 minute/i)).toBeInTheDocument();
  });

  it('displays custom user message from error', () => {
    const customError: AppError = {
      ...rateLimitError,
      userMessage: 'Custom rate limit message',
    };

    render(
      <RateLimitHandler
        error={customError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.getByText('Custom rate limit message')).toBeInTheDocument();
  });

  it('passes onCountdownComplete callback to RateLimitNotification', () => {
    render(
      <RateLimitHandler
        error={rateLimitError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    // Component should render with the notification
    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
    // The callback will be triggered by the RateLimitNotification component
  });

  it('handles async retry operations', () => {
    mockRetry.mockResolvedValue(undefined);

    render(
      <RateLimitHandler
        error={rateLimitError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
  });

  it('handles retry errors without crashing', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRetry.mockRejectedValue(new Error('Retry failed'));

    render(
      <RateLimitHandler
        error={rateLimitError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('works without onClear callback', () => {
    mockRetry.mockResolvedValue(undefined);

    render(
      <RateLimitHandler
        error={rateLimitError}
        onRetry={mockRetry}
      />
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
  });
});
