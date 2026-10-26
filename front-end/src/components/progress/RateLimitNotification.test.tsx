// Tests for RateLimitNotification component
// Requirements: 7.4, 8.4

import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { RateLimitNotification } from './RateLimitNotification';

describe('RateLimitNotification', () => {
  it('displays rate limit message', () => {
    render(<RateLimitNotification waitTimeSeconds={60} />);

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
    expect(
      screen.getByText(/YouTube API rate limit has been reached/i),
    ).toBeInTheDocument();
  });

  it('displays custom message when provided', () => {
    const customMessage = 'Custom rate limit message';
    render(
      <RateLimitNotification waitTimeSeconds={60} message={customMessage} />,
    );

    expect(screen.getByText(customMessage)).toBeInTheDocument();
  });

  it('displays countdown timer in seconds', () => {
    render(<RateLimitNotification waitTimeSeconds={30} />);

    expect(screen.getByText(/Retrying in/i)).toBeInTheDocument();
    expect(screen.getByText(/30 seconds/i)).toBeInTheDocument();
  });

  it('displays countdown timer in minutes and seconds', () => {
    render(<RateLimitNotification waitTimeSeconds={90} />);

    expect(screen.getByText(/Retrying in/i)).toBeInTheDocument();
    expect(screen.getByText(/1m 30s/i)).toBeInTheDocument();
  });

  it('displays countdown timer in minutes only', () => {
    render(<RateLimitNotification waitTimeSeconds={120} />);

    expect(screen.getByText(/Retrying in/i)).toBeInTheDocument();
    expect(screen.getByText(/2 minutes/i)).toBeInTheDocument();
  });

  it('hides countdown when showCountdown is false', () => {
    render(
      <RateLimitNotification waitTimeSeconds={60} showCountdown={false} />,
    );

    expect(screen.queryByText(/Retrying in/i)).not.toBeInTheDocument();
  });

  it('displays progress bar when countdown is shown', () => {
    const { container } = render(
      <RateLimitNotification waitTimeSeconds={60} />,
    );

    // Progress component should be rendered
    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toBeInTheDocument();
  });

  it('handles single second correctly', () => {
    render(<RateLimitNotification waitTimeSeconds={1} />);

    expect(screen.getByText(/1 second$/i)).toBeInTheDocument();
  });

  it('handles single minute correctly', () => {
    render(<RateLimitNotification waitTimeSeconds={60} />);

    expect(screen.getByText(/1 minute$/i)).toBeInTheDocument();
  });

  it('updates remaining seconds when waitTimeSeconds prop changes', () => {
    const { rerender } = render(<RateLimitNotification waitTimeSeconds={60} />);
    expect(screen.getByText(/1 minute$/i)).toBeInTheDocument();

    rerender(<RateLimitNotification waitTimeSeconds={30} />);
    expect(screen.getByText(/30 seconds/i)).toBeInTheDocument();
  });

  it('ticks countdown with setInterval, computes progress percentage, and calls onCountdownComplete on zero', () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(
      <RateLimitNotification
        waitTimeSeconds={10}
        onCountdownComplete={onComplete}
      />,
    );

    expect(screen.getByText(/10 seconds/i)).toBeInTheDocument();
    let indicator = screen.getByRole('progressbar').firstElementChild;
    // At start: 0% complete -> translateX(-100%)
    expect(indicator).toHaveStyle({ transform: 'translateX(-100%)' });

    // Advance 5 seconds (50% progress)
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText(/5 seconds/i)).toBeInTheDocument();
    indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-50%)' });
    expect(onComplete).not.toHaveBeenCalled();

    // Advance remaining 5 seconds
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onComplete).toHaveBeenCalled();
    expect(screen.getByText('Retrying now...')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    vi.useRealTimers();
  });

  it('cleans up interval timer on unmount', () => {
    vi.useFakeTimers();
    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
    const { unmount } = render(<RateLimitNotification waitTimeSeconds={10} />);

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();

    clearIntervalSpy.mockRestore();
    vi.useRealTimers();
  });

  it('calls onCountdownComplete callback immediately when waitTimeSeconds is 0', () => {
    const onComplete = vi.fn();
    render(
      <RateLimitNotification
        waitTimeSeconds={0}
        onCountdownComplete={onComplete}
      />,
    );

    // When countdown is already at 0, callback should be called
    expect(onComplete).toHaveBeenCalled();
  });

  it('displays "Retrying now..." when countdown is at zero', () => {
    render(<RateLimitNotification waitTimeSeconds={0} />);

    expect(screen.getByText('Retrying now...')).toBeInTheDocument();
  });
});
