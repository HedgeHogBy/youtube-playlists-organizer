// Tests for RateLimitHandler component and useRateLimitHandler hook
// Requirements: 7.4, 8.4

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { RateLimitHandler, useRateLimitHandler } from './RateLimitHandler';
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
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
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
    expect(screen.getAllByText(/60 seconds|1 minute/i).length).toBeGreaterThan(0);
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

  it('hides notification while retrying, calls onRetry and onClear on countdown completion, and restores state in finally', async () => {
    let resolveRetry!: () => void;
    const retryPromise = new Promise<void>((resolve) => {
      resolveRetry = resolve;
    });
    mockRetry.mockReturnValueOnce(retryPromise);

    const shortError: AppError = {
      ...rateLimitError,
      retryAfter: 1,
    };

    render(
      <RateLimitHandler
        error={shortError}
        onRetry={mockRetry}
      />
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();

    // Advance 1 second so countdown completes -> triggers handleCountdownComplete
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockRetry).toHaveBeenCalledTimes(1);
    // While retryPromise is pending, isRetrying is true -> notification is hidden (returns null)
    expect(screen.queryByText('Rate Limit Reached')).not.toBeInTheDocument();

    // Resolve retry -> finally sets isRetrying(false) -> since onClear wasn't passed, error is still present so notification reappears
    await act(async () => {
      resolveRetry();
      await retryPromise;
    });

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
  });

  it('uses updated onRetry and onClear callbacks when props change before countdown completes', async () => {
    let resolveSecond!: () => void;
    const secondPromise = new Promise<void>((resolve) => {
      resolveSecond = resolve;
    });
    const firstRetry = vi.fn();
    const secondRetry = vi.fn().mockImplementation(() => secondPromise);
    const firstClear = vi.fn();
    const secondClear = vi.fn();

    const shortError: AppError = {
      ...rateLimitError,
      retryAfter: 1,
    };

    const { rerender } = render(
      <RateLimitHandler
        error={shortError}
        onRetry={firstRetry}
        onClear={firstClear}
      />
    );

    rerender(
      <RateLimitHandler
        error={shortError}
        onRetry={secondRetry}
        onClear={secondClear}
      />
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(firstRetry).not.toHaveBeenCalled();
    expect(secondRetry).toHaveBeenCalledTimes(1);
    expect(firstClear).not.toHaveBeenCalled();
    expect(secondClear).not.toHaveBeenCalled();

    await act(async () => {
      resolveSecond();
      await secondPromise;
    });

    expect(secondClear).toHaveBeenCalledTimes(1);
  });

  it('logs error and resets isRetrying when onRetry rejects', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const retryFailure = new Error('Retry network failure');
    let rejectRetry!: (err: Error) => void;
    const retryPromise = new Promise<void>((_, reject) => {
      rejectRetry = reject;
    });
    mockRetry.mockImplementationOnce(() => retryPromise);

    const shortError: AppError = {
      ...rateLimitError,
      retryAfter: 1,
    };

    render(
      <RateLimitHandler
        error={shortError}
        onRetry={mockRetry}
        onClear={mockClear}
      />
    );

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockClear).not.toHaveBeenCalled();

    await act(async () => {
      rejectRetry(retryFailure);
      try {
        await retryPromise;
      } catch {
        // Expected rejection
      }
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith('Retry failed:', retryFailure);
    // isRetrying reset to false in finally block
    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
  });

  it('manages rate limit state and clears error after retry via useRateLimitHandler hook', async () => {
    const retryFn1 = vi.fn().mockResolvedValue(undefined);
    const retryFn2 = vi.fn().mockResolvedValue(undefined);

    let exposedSetError!: (err: AppError | null) => void;
    let currentError: AppError | null = null;

    function TestHarness({ onRetry }: { onRetry: () => void | Promise<void> }) {
      const { error, setError, RateLimitDisplay } = useRateLimitHandler(onRetry);
      exposedSetError = setError;
      currentError = error;
      return (
        <div>
          <span data-testid="has-error">{error ? error.code : 'none'}</span>
          <RateLimitDisplay />
        </div>
      );
    }

    const { rerender } = render(<TestHarness onRetry={retryFn1} />);

    expect(screen.getByTestId('has-error').textContent).toBe('none');
    expect(screen.queryByText('Rate Limit Reached')).not.toBeInTheDocument();

    // Set rate limit error with 1s wait
    act(() => {
      exposedSetError({
        ...rateLimitError,
        retryAfter: 1,
      });
    });

    expect(currentError).not.toBeNull();
    expect(screen.getByTestId('has-error').textContent).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();

    // Update onRetry prop to verify RateLimitDisplay dependency array
    rerender(<TestHarness onRetry={retryFn2} />);

    // Advance 1s to trigger countdown completion -> calls retryFn2 and clears error to null
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(retryFn1).not.toHaveBeenCalled();
    expect(retryFn2).toHaveBeenCalledTimes(1);
    expect(currentError).toBeNull();
    expect(screen.getByTestId('has-error').textContent).toBe('none');
    expect(screen.queryByText('Rate Limit Reached')).not.toBeInTheDocument();
  });
});
