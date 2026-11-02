// Tests for ErrorMessage, ErrorBoundary, ErrorPage, and Toast components
// Requirements: 1.7, 2.9, 8.5

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorMessage } from './ErrorMessage';
import { ErrorBoundary } from './ErrorBoundary';
import { ErrorPage } from './ErrorPage';
import { Toast, ToastContainer } from './Toast';
import { createAppError } from '@/lib/error-utils';
import { ErrorCodes } from '@/lib/types';

describe('ErrorMessage', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should render error message with default empty className', () => {
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );

    render(<ErrorMessage error={error} />);

    expect(
      screen.getByText('Please check your connection'),
    ).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert.className).toBe(
      'bg-red-50 border border-red-200 rounded-lg p-4 ',
    );
  });

  it('should show retry button only when BOTH retryable and onRetry are truthy', () => {
    const retryableError = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );
    const nonRetryableError = createAppError(
      ErrorCodes.AUTH_EXPIRED,
      'Auth expired',
      'Please reconnect',
      false,
    );
    const onRetry = vi.fn();

    // retryable=true, onRetry provided -> shown
    const { unmount: u1 } = render(
      <ErrorMessage error={retryableError} onRetry={onRetry} />,
    );
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).not.toBeDisabled();
    u1();

    // retryable=true, onRetry omitted -> not shown
    const { unmount: u2 } = render(<ErrorMessage error={retryableError} />);
    expect(
      screen.queryByRole('button', { name: /retry/i }),
    ).not.toBeInTheDocument();
    u2();

    // retryable=false, onRetry provided -> not shown
    const { unmount: u3 } = render(
      <ErrorMessage error={nonRetryableError} onRetry={onRetry} />,
    );
    expect(
      screen.queryByRole('button', { name: /retry/i }),
    ).not.toBeInTheDocument();
    u3();
  });

  it('should handle retryDelay countdown timer and disable retry button until countdown reaches 0', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout');
    const errorWithDelay = createAppError(
      ErrorCodes.YOUTUBE_RATE_LIMIT,
      'Rate limit',
      'Too many requests',
      true,
      2,
    );
    const onRetry = vi.fn();

    const { unmount } = render(
      <ErrorMessage error={errorWithDelay} onRetry={onRetry} />,
    );

    const retryButton = screen.getByRole('button', { name: /retry/i });
    expect(retryButton).toBeDisabled();
    expect(
      screen.getByText('Retry available in 2 seconds...'),
    ).toBeInTheDocument();

    // Advance 1 second -> countdown becomes 1
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(
      screen.getByText('Retry available in 1 seconds...'),
    ).toBeInTheDocument();
    expect(retryButton).toBeDisabled();

    // Advance 1 second -> countdown becomes 0
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText(/Retry available in/i)).not.toBeInTheDocument();
    expect(retryButton).not.toBeDisabled();

    // Advance another second -> should not go negative or restart
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText(/Retry available in/i)).not.toBeInTheDocument();
    expect(retryButton).not.toBeDisabled();

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('should clear timeout if unmounted while countdown is active', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout');
    const errorWithDelay = createAppError(
      ErrorCodes.YOUTUBE_RATE_LIMIT,
      'Rate limit',
      'Too many requests',
      true,
      5,
    );

    const { unmount } = render(<ErrorMessage error={errorWithDelay} />);
    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('should call onRetry when retry button clicked', async () => {
    const user = userEvent.setup();
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );
    const onRetry = vi.fn();

    render(<ErrorMessage error={error} onRetry={onRetry} />);

    const retryButton = screen.getByRole('button', { name: /retry/i });
    await user.click(retryButton);

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('should show dismiss button when onDismiss provided and call it on click', async () => {
    const user = userEvent.setup();
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );
    const onDismiss = vi.fn();

    render(<ErrorMessage error={error} onDismiss={onDismiss} />);

    const dismissButton = screen.getByLabelText('Dismiss error');
    expect(dismissButton).toBeInTheDocument();
    await user.click(dismissButton);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('should handle regular Error objects', () => {
    const error = new Error('Something went wrong');

    render(<ErrorMessage error={error} />);

    expect(screen.getByText(/unexpected error/i)).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );

    const { container } = render(
      <ErrorMessage error={error} className="custom-class" />,
    );

    const alertDiv = container.querySelector('.custom-class');
    expect(alertDiv).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { href: 'http://localhost/current' },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('renders children when no error occurs', () => {
    render(
      <ErrorBoundary>
        <div>Healthy Child</div>
      </ErrorBoundary>,
    );

    expect(screen.getByText('Healthy Child')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });

  it('catches error, renders default fallback UI, resets on Try Again, and navigates home on Go to Home', () => {
    vi.stubEnv('NODE_ENV', 'production');
    let shouldThrow = true;
    const Thrower = () => {
      if (shouldThrow) {
        throw new Error('Boom failure');
      }
      return <div>Recovered Child</div>;
    };

    const onError = vi.fn();

    render(
      <ErrorBoundary onError={onError}>
        <Thrower />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.getByText('An unexpected error occurred. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Technical details')).not.toBeInTheDocument();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(console.error).not.toHaveBeenCalledWith(
      'ErrorBoundary caught an error:',
      expect.anything(),
      expect.anything(),
    );

    // Click Go to Home
    fireEvent.click(screen.getByRole('button', { name: 'Go to Home' }));
    expect(window.location.href).toBe('/');

    // Click Try Again to reset state
    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Recovered Child')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });

  it('logs error and shows technical details in development mode', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const err = new Error('Dev error message');
    err.stack = 'Error: Dev error message\n    at Thrower';

    const Thrower = () => {
      throw err;
    };

    render(
      <ErrorBoundary>
        <Thrower />
      </ErrorBoundary>,
    );

    expect(console.error).toHaveBeenCalledWith(
      'ErrorBoundary caught an error:',
      err,
      expect.anything(),
    );
    expect(screen.getByText('Technical details')).toBeInTheDocument();
    expect(screen.getByText(/Error: Dev error message/)).toBeInTheDocument();
  });

  it('uses custom fallback when provided and supports reset callback', () => {
    let shouldThrow = true;
    const Thrower = () => {
      if (shouldThrow) {
        throw new Error('Custom fallback error');
      }
      return <div>Custom Recovered</div>;
    };

    render(
      <ErrorBoundary
        fallback={(error, reset) => (
          <div>
            <span>Custom Error: {error.message}</span>
            <button onClick={reset}>Custom Reset</button>
          </div>
        )}
      >
        <Thrower />
      </ErrorBoundary>,
    );

    expect(
      screen.getByText('Custom Error: Custom fallback error'),
    ).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Custom Reset' }));
    expect(screen.getByText('Custom Recovered')).toBeInTheDocument();
  });
});

describe('ErrorPage', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { href: 'http://localhost/error' },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('renders error page with default showHomeButton=true and navigates to / on click', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Internal net fail',
      'User friendly network fail',
      true,
    );
    const onRetry = vi.fn();

    render(<ErrorPage error={error} onRetry={onRetry} />);

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('User friendly network fail')).toBeInTheDocument();
    expect(screen.queryByText('Technical details')).not.toBeInTheDocument();

    const tryAgainBtn = screen.getByRole('button', { name: /try again/i });
    fireEvent.click(tryAgainBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);

    const homeBtn = screen.getByRole('button', { name: /go to home/i });
    fireEvent.click(homeBtn);
    expect(window.location.href).toBe('/');
  });

  it('hides Try Again when not retryable or when onRetry is omitted, and hides Home button when showHomeButton=false', () => {
    const retryableError = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Net fail',
      'Retryable msg',
      true,
    );
    const nonRetryableError = createAppError(
      ErrorCodes.AUTH_EXPIRED,
      'Auth fail',
      'Non-retryable msg',
      false,
    );

    // retryable=true, onRetry omitted, showHomeButton=false
    const { unmount } = render(
      <ErrorPage error={retryableError} showHomeButton={false} />,
    );
    expect(
      screen.queryByRole('button', { name: /try again/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /go to home/i }),
    ).not.toBeInTheDocument();
    unmount();

    // retryable=false, onRetry provided
    render(<ErrorPage error={nonRetryableError} onRetry={vi.fn()} />);
    expect(
      screen.queryByRole('button', { name: /try again/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /go to home/i }),
    ).toBeInTheDocument();
  });

  it('shows technical details in development environment', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const error = createAppError(
      ErrorCodes.YOUTUBE_QUOTA,
      'Quota limit reached in API',
      'Quota exceeded for today',
      false,
    );

    render(<ErrorPage error={error} />);

    expect(screen.getByText('Technical details')).toBeInTheDocument();
    expect(screen.getByText(/YOUTUBE_QUOTA/)).toBeInTheDocument();
    expect(screen.getByText(/Quota limit reached in API/)).toBeInTheDocument();
  });
});

describe('Toast and ToastContainer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders success, error, and info styling variants and normalizes error prop', () => {
    const onClose = vi.fn();

    const { unmount: u1 } = render(
      <Toast type="success" message="Saved successfully" onClose={onClose} />,
    );
    const alert1 = screen.getByRole('alert');
    expect(alert1.className).toContain('bg-green-50 border-green-200');
    expect(alert1.className).toContain('opacity-100 translate-y-0');
    expect(alert1.className).not.toContain('opacity-0 translate-y-2');
    const msg1 = screen.getByText('Saved successfully');
    expect(msg1.className).toBe('text-sm font-medium text-green-900');
    u1();

    const appError = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Raw error',
      'Normalized error text',
      true,
    );
    const { unmount: u2 } = render(
      <Toast
        type="error"
        message="Fallback"
        error={appError}
        onClose={onClose}
      />,
    );
    const alert2 = screen.getByRole('alert');
    expect(alert2.className).toContain('bg-red-50 border-red-200');
    const msg2 = screen.getByText('Normalized error text');
    expect(msg2.className).toBe('text-sm font-medium text-red-900');
    u2();

    const { unmount: u3 } = render(
      <Toast type="info" message="Heads up info" onClose={onClose} />,
    );
    const alert3 = screen.getByRole('alert');
    expect(alert3.className).toContain('bg-blue-50 border-blue-200');
    const msg3 = screen.getByText('Heads up info');
    expect(msg3.className).toBe('text-sm font-medium text-blue-900');
    u3();
  });

  it('auto-dismisses after duration with 300ms fade-out animation and cleans up timer on unmount', () => {
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout');
    const onClose = vi.fn();

    const { unmount } = render(
      <Toast
        type="info"
        message="Auto close"
        duration={2000}
        onClose={onClose}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('opacity-100 translate-y-0');

    // Before duration completes
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(alert.className).toContain('opacity-100 translate-y-0');
    expect(onClose).not.toHaveBeenCalled();

    // At duration (2000ms) -> sets isVisible=false
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(alert.className).toContain('opacity-0 translate-y-2');
    expect(alert.className).not.toContain('opacity-100 translate-y-0');
    expect(onClose).not.toHaveBeenCalled();

    // After 300ms animation -> calls onClose
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('does not auto-dismiss when duration is 0 or negative', () => {
    const onClose = vi.fn();

    const { unmount } = render(
      <Toast
        type="success"
        message="Persistent"
        duration={0}
        onClose={onClose}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByRole('alert').className).toContain(
      'opacity-100 translate-y-0',
    );
    expect(onClose).not.toHaveBeenCalled();
    unmount();
  });

  it('fades out and calls onClose after 300ms when Close notification button is clicked', () => {
    const onClose = vi.fn();

    render(
      <Toast
        type="info"
        message="Manual close"
        duration={0}
        onClose={onClose}
      />,
    );

    const alert = screen.getByRole('alert');
    fireEvent.click(screen.getByLabelText('Close notification'));

    expect(alert.className).toContain('opacity-0 translate-y-2');
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders multiple toasts in ToastContainer and calls onRemove with toast id', () => {
    const onRemove = vi.fn();
    const toasts = [
      {
        id: 't1',
        type: 'success' as const,
        message: 'First toast',
        duration: 0,
      },
      { id: 't2', type: 'info' as const, message: 'Second toast', duration: 0 },
    ];

    render(<ToastContainer toasts={toasts} onRemove={onRemove} />);

    expect(screen.getByText('First toast')).toBeInTheDocument();
    expect(screen.getByText('Second toast')).toBeInTheDocument();

    const closeButtons = screen.getAllByLabelText('Close notification');
    fireEvent.click(closeButtons[1]);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onRemove).toHaveBeenCalledWith('t2');
  });
});
