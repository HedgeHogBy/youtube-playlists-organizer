// Tests for RateLimitNotification component
// Requirements: 7.4, 8.4

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  it('calls onCountdownComplete callback when provided', () => {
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
