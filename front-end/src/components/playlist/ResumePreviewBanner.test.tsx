import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ResumePreviewBanner } from './ResumePreviewBanner';
import type { PreviewSession } from '@/lib/types';

describe('ResumePreviewBanner', () => {
  const mockSession: PreviewSession = {
    playlistId: 'PL_TEST_123',
    playlistTitle: 'Favorite Tech Talks',
    contentHash: 'hash_xyz',
    videos: [],
    videosCount: 25,
    categories: [
      { id: 'c1', name: 'AI & ML', videoIds: ['v1'], confidence: 0.9 },
      { id: 'c2', name: 'Web Dev', videoIds: ['v2'], confidence: 0.85 },
      { id: 'c3', name: 'System Design', videoIds: ['v3'], confidence: 0.8 },
    ],
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    updatedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    status: 'pending_review',
  };

  it('renders interrupted session details correctly across tier variants', () => {
    const { rerender } = render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
      />,
    );

    expect(screen.getByText('Unfinished Sorting Preview')).toBeInTheDocument();
    expect(screen.getByText('Favorite Tech Talks')).toBeInTheDocument();
    expect(
      screen.getByText('Favorite Tech Talks').closest('p')?.textContent,
    ).toBe(
      'Favorite Tech Talks • 25 videos • 3 categories suggested • Tier: unknown',
    );
    expect(screen.getByText('Resume Review')).toBeInTheDocument();
    expect(screen.getByText('Discard')).toBeInTheDocument();

    const banner = screen.getByTestId('resume-preview-banner');
    expect(banner.className).toContain(
      'border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50 shadow-sm',
    );
    expect(banner.className.trim()).toMatch(/shadow-sm$/);

    rerender(
      <ResumePreviewBanner
        session={{ ...mockSession, tier: 'quality' }}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
      />,
    );
    expect(
      screen.getByText('Favorite Tech Talks').closest('p')?.textContent,
    ).toBe(
      'Favorite Tech Talks • 25 videos • 3 categories suggested • Tier: High Quality',
    );

    rerender(
      <ResumePreviewBanner
        session={{ ...mockSession, tier: 'fast' }}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
      />,
    );
    expect(
      screen.getByText('Favorite Tech Talks').closest('p')?.textContent,
    ).toBe(
      'Favorite Tech Talks • 25 videos • 3 categories suggested • Tier: Fast',
    );
  });

  it('applies custom className when provided', () => {
    render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
        className="custom-banner-class"
      />,
    );

    const banner = screen.getByTestId('resume-preview-banner');
    expect(banner).toHaveClass('custom-banner-class');
    expect(banner).toHaveClass('border-blue-300');
  });

  describe('formatSessionAge relative time boundaries', () => {
    const baseTime = new Date('2026-03-15T12:00:00.000Z').getTime();

    it.each([
      { offsetMs: 0, expected: 'just now', desc: '0ms (< 1 min)' },
      { offsetMs: 59 * 1000, expected: 'just now', desc: '59s (< 1 min)' },
      { offsetMs: 60 * 1000, expected: '1m ago', desc: 'exact 1 min boundary' },
      { offsetMs: 5 * 60 * 1000, expected: '5m ago', desc: '5 mins' },
      {
        offsetMs: 59 * 60 * 1000,
        expected: '59m ago',
        desc: '59 mins (< 60 mins)',
      },
      {
        offsetMs: 60 * 60 * 1000,
        expected: '1h ago',
        desc: 'exact 60 mins (1 hour) boundary',
      },
      { offsetMs: 3 * 60 * 60 * 1000, expected: '3h ago', desc: '3 hours' },
      {
        offsetMs: 23 * 60 * 60 * 1000,
        expected: '23h ago',
        desc: '23 hours (< 24 hours)',
      },
      {
        offsetMs: 24 * 60 * 60 * 1000,
        expected: 'yesterday',
        desc: 'exact 24 hours (1 day) boundary',
      },
      {
        offsetMs: 47 * 60 * 60 * 1000,
        expected: 'yesterday',
        desc: '47 hours (still 1 day)',
      },
      {
        offsetMs: 2 * 24 * 60 * 60 * 1000,
        expected: '2 days ago',
        desc: 'exact 2 days boundary',
      },
      {
        offsetMs: 4 * 24 * 60 * 60 * 1000,
        expected: '4 days ago',
        desc: '4 days',
      },
      {
        offsetMs: 6 * 24 * 60 * 60 * 1000,
        expected: '6 days ago',
        desc: '6 days (< 7 days)',
      },
    ])('formats $desc as "$expected"', ({ offsetMs, expected }) => {
      vi.useFakeTimers();
      vi.setSystemTime(baseTime);
      try {
        const createdAt = new Date(baseTime - offsetMs).toISOString();
        render(
          <ResumePreviewBanner
            session={{ ...mockSession, createdAt }}
            onResume={vi.fn()}
            onDiscard={vi.fn()}
          />,
        );
        expect(screen.getByText(expected)).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('formats >= 7 days using toLocaleDateString', () => {
      vi.useFakeTimers();
      vi.setSystemTime(baseTime);
      try {
        const sevenDaysAgo = new Date(baseTime - 7 * 24 * 60 * 60 * 1000);
        const expectedDateStr = sevenDaysAgo.toLocaleDateString();
        render(
          <ResumePreviewBanner
            session={{ ...mockSession, createdAt: sevenDaysAgo.toISOString() }}
            onResume={vi.fn()}
            onDiscard={vi.fn()}
          />,
        );
        expect(screen.getByText(expectedDateStr)).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('calls onResume when Resume Review button is clicked', async () => {
    const user = userEvent.setup();
    const handleResume = vi.fn();

    render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={handleResume}
        onDiscard={vi.fn()}
      />,
    );

    const resumeBtn = screen.getByTestId('resume-review-button');
    await user.click(resumeBtn);

    expect(handleResume).toHaveBeenCalledTimes(1);
  });

  it('opens confirmation dialog when Discard is clicked and calls onDiscard upon confirmation and closes dialog', async () => {
    const user = userEvent.setup();
    const handleDiscard = vi.fn();

    render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={handleDiscard}
      />,
    );

    const discardBtn = screen.getByTestId('discard-preview-button');
    await user.click(discardBtn);

    // Dialog should appear
    expect(screen.getByText('Discard Sorting Preview?')).toBeInTheDocument();
    const desc = screen.getByText(
      /Are you sure you want to discard the sorting preview/i,
    );
    expect(desc).toBeInTheDocument();
    expect(desc.textContent).toContain(
      'discard the sorting preview for Favorite Tech Talks?',
    );

    // Confirm discard button has exact default text
    const confirmBtn = screen.getByTestId('confirm-discard-button');
    expect(confirmBtn).toHaveTextContent('Yes, Discard Preview');
    await user.click(confirmBtn);

    expect(handleDiscard).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.queryByText('Discard Sorting Preview?'),
      ).not.toBeInTheDocument();
    });
  });

  it('cancels discard when Cancel is clicked in dialog', async () => {
    const user = userEvent.setup();
    const handleDiscard = vi.fn();

    render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={handleDiscard}
      />,
    );

    await user.click(screen.getByTestId('discard-preview-button'));
    expect(screen.getByText('Discard Sorting Preview?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(
        screen.queryByText('Discard Sorting Preview?'),
      ).not.toBeInTheDocument();
    });
    expect(handleDiscard).not.toHaveBeenCalled();
  });

  it('disables buttons when isResuming is true', () => {
    render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
        isResuming
      />,
    );

    expect(screen.getByText('Resuming...')).toBeDisabled();
    expect(screen.getByTestId('discard-preview-button')).toBeDisabled();
  });

  it('disables buttons and shows Discarding... text in dialog when isDiscarding is true', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
        isDiscarding={false}
      />,
    );

    // Open dialog first while not discarding
    await user.click(screen.getByTestId('discard-preview-button'));
    expect(screen.getByTestId('confirm-discard-button')).toHaveTextContent(
      'Yes, Discard Preview',
    );

    // Rerender with isDiscarding=true
    rerender(
      <ResumePreviewBanner
        session={mockSession}
        onResume={vi.fn()}
        onDiscard={vi.fn()}
        isDiscarding
      />,
    );

    expect(screen.getByTestId('discard-preview-button')).toBeDisabled();
    expect(screen.getByTestId('resume-review-button')).toBeDisabled();
    expect(screen.getByTestId('confirm-discard-button')).toHaveTextContent(
      'Discarding...',
    );
    expect(screen.getByTestId('confirm-discard-button')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});
