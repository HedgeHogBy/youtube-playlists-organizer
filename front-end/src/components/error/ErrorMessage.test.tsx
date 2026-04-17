// Tests for ErrorMessage component
// Requirements: 1.7, 2.9, 8.5

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorMessage } from './ErrorMessage';
import { createAppError } from '@/lib/error-utils';
import { ErrorCodes } from '@/lib/types';

describe('ErrorMessage', () => {
  it('should render error message', () => {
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
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('should show retry button for retryable errors', () => {
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );
    const onRetry = vi.fn();

    render(<ErrorMessage error={error} onRetry={onRetry} />);

    const retryButton = screen.getByRole('button', { name: /retry/i });
    expect(retryButton).toBeInTheDocument();
  });

  it('should not show retry button for non-retryable errors', () => {
    const error = createAppError(
      ErrorCodes.AUTH_EXPIRED,
      'Auth expired',
      'Please reconnect',
      false,
    );

    render(<ErrorMessage error={error} />);

    expect(
      screen.queryByRole('button', { name: /retry/i }),
    ).not.toBeInTheDocument();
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

  it('should show dismiss button when onDismiss provided', () => {
    const error = createAppError(
      ErrorCodes.NETWORK_ERROR,
      'Network failed',
      'Please check your connection',
      true,
    );
    const onDismiss = vi.fn();

    render(<ErrorMessage error={error} onDismiss={onDismiss} />);

    expect(screen.getByLabelText('Dismiss error')).toBeInTheDocument();
  });

  it('should call onDismiss when dismiss button clicked', async () => {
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
