// Unit tests for CachedAnalysisPrompt component
// Requirements: 11.5, 11.9

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CachedAnalysisPrompt } from './CachedAnalysisPrompt';
import type { AnalysisCache } from '@/lib/types';

describe('CachedAnalysisPrompt', () => {
  const mockOnRestore = vi.fn();
  const mockOnRefresh = vi.fn();

  const createMockCache = (daysOld: number): AnalysisCache => {
    const now = new Date();
    const cachedAt = new Date(now.getTime() - daysOld * 24 * 60 * 60 * 1000);
    const expiresAt = new Date(cachedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

    return {
      playlistId: 'test-playlist-id',
      contentHash: 'abc123',
      categories: [
        {
          id: 'cat1',
          name: 'Technology',
          videoIds: ['vid1', 'vid2', 'vid3'],
          confidence: 0.9,
        },
        {
          id: 'cat2',
          name: 'Gaming',
          videoIds: ['vid4', 'vid5'],
          confidence: 0.85,
        },
      ],
      cachedAt: cachedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders cache information correctly', () => {
    const cache = createMockCache(5);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(screen.getByText('Cached Analysis Available')).toBeInTheDocument();
    expect(
      screen.getByText('Previous analysis found for this playlist'),
    ).toBeInTheDocument();
  });

  it('displays correct category and video counts', () => {
    const cache = createMockCache(5);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(screen.getByText('2')).toBeInTheDocument(); // 2 categories
    expect(screen.getByText('5')).toBeInTheDocument(); // 5 videos total
  });

  it('shows "Valid" badge for recent cache', () => {
    const cache = createMockCache(5);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(screen.getByText('Valid')).toBeInTheDocument();
  });

  it('shows "Expired" badge for expired cache', () => {
    const cache = createMockCache(35); // 35 days old (expired)
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(screen.getByText('Expired')).toBeInTheDocument();
  });

  it('displays warning when cache is older than 30 days', () => {
    const cache = createMockCache(35);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(screen.getByText('Cache is older than 30 days')).toBeInTheDocument();
    expect(
      screen.getByText(/The cached analysis may be outdated/),
    ).toBeInTheDocument();
  });

  it('does not display warning when cache is less than 30 days old', () => {
    const cache = createMockCache(15);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(
      screen.queryByText('Cache is older than 30 days'),
    ).not.toBeInTheDocument();
  });

  it('calls onRestore when restore button is clicked', async () => {
    const user = userEvent.setup();
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    const restoreButton = screen.getByRole('button', {
      name: /Restore Cached Analysis/i,
    });
    await user.click(restoreButton);

    expect(mockOnRestore).toHaveBeenCalledTimes(1);
  });

  it('calls onRefresh when refresh button is clicked', async () => {
    const user = userEvent.setup();
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    const refreshButton = screen.getByRole('button', {
      name: /Run Fresh Analysis/i,
    });
    await user.click(refreshButton);

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it('disables buttons when isRestoring is true', () => {
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
        isRestoring
      />,
    );

    const restoreButton = screen.getByRole('button', { name: /Restoring/i });
    const refreshButton = screen.getByRole('button', {
      name: /Run Fresh Analysis/i,
    });

    expect(restoreButton).toBeDisabled();
    expect(refreshButton).toBeDisabled();
  });

  it('disables buttons when isRefreshing is true', () => {
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
        isRefreshing
      />,
    );

    const restoreButton = screen.getByRole('button', {
      name: /Restore Cached Analysis/i,
    });
    const refreshButton = screen.getByRole('button', { name: /Analyzing/i });

    expect(restoreButton).toBeDisabled();
    expect(refreshButton).toBeDisabled();
  });

  it('shows loading state for restore button', () => {
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
        isRestoring
      />,
    );

    expect(screen.getByText('Restoring...')).toBeInTheDocument();
  });

  it('shows loading state for refresh button', () => {
    const cache = createMockCache(5);

    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
        isRefreshing
      />,
    );

    expect(screen.getByText('Analyzing...')).toBeInTheDocument();
  });

  describe('cache age formatting', () => {
    it('displays "just now" for very recent cache', () => {
      const cache = createMockCache(0);
      render(
        <CachedAnalysisPrompt
          cache={cache}
          onRestore={mockOnRestore}
          onRefresh={mockOnRefresh}
        />,
      );

      expect(screen.getByText(/just now/i)).toBeInTheDocument();
    });

    it('displays hours for cache less than 1 day old', () => {
      const cache = createMockCache(0.5); // 12 hours
      render(
        <CachedAnalysisPrompt
          cache={cache}
          onRestore={mockOnRestore}
          onRefresh={mockOnRefresh}
        />,
      );

      expect(screen.getByText(/12 hours ago/i)).toBeInTheDocument();
    });

    it('displays days for cache less than 30 days old', () => {
      const cache = createMockCache(15);
      render(
        <CachedAnalysisPrompt
          cache={cache}
          onRestore={mockOnRestore}
          onRefresh={mockOnRefresh}
        />,
      );

      expect(screen.getByText(/15 days ago/i)).toBeInTheDocument();
    });

    it('displays months for cache older than 30 days', () => {
      const cache = createMockCache(60);
      render(
        <CachedAnalysisPrompt
          cache={cache}
          onRestore={mockOnRestore}
          onRefresh={mockOnRefresh}
        />,
      );

      expect(screen.getByText(/2 months ago/i)).toBeInTheDocument();
    });
  });

  it('highlights refresh button when cache is old', () => {
    const cache = createMockCache(35);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    const refreshButton = screen.getByRole('button', {
      name: /Run Fresh Analysis/i,
    });
    // When cache is old, refresh button should have default variant (primary background)
    expect(refreshButton.className).toContain('bg-primary');
  });

  it('renders informational text about restoring', () => {
    const cache = createMockCache(5);
    render(
      <CachedAnalysisPrompt
        cache={cache}
        onRestore={mockOnRestore}
        onRefresh={mockOnRefresh}
      />,
    );

    expect(
      screen.getByText(
        /Restoring will load the previous categorization results/,
      ),
    ).toBeInTheDocument();
  });
});
