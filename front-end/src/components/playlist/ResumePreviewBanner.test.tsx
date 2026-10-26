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
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    status: 'pending_review',
  };

  it('renders interrupted session details correctly', () => {
    render(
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

  it('opens confirmation dialog when Discard is clicked and calls onDiscard upon confirmation', async () => {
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

    expect(screen.getByText('Discard Sorting Preview?')).toBeInTheDocument();
    const confirmBtn = screen.getByTestId('confirm-discard-button');
    await user.click(confirmBtn);

    expect(handleDiscard).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.queryByText('Discard Sorting Preview?'),
      ).not.toBeInTheDocument();
    });
  });
});
