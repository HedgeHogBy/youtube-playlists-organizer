// Tests for ReviewClient component
// Requirements: 6.1, 6.2, 6.3, 6.4, 6.5

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewClient } from './ReviewClient';
import { useAppStore } from '@/store/useAppStore';
import type { CategorySuggestion, Video, Playlist } from '@/lib/types';

// Mock next/navigation
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock components and expose prop callbacks so selector arrow function mutants are killed
vi.mock('@/components/category/CategoryList', () => ({
  CategoryList: ({ categories }: { categories: CategorySuggestion[] }) => (
    <div data-testid="category-list">
      {categories.map((cat) => (
        <div key={cat.id} data-testid={`category-${cat.id}`}>
          {cat.name}
        </div>
      ))}
    </div>
  ),
}));

vi.mock('@/components/category/CategoryEditor', () => ({
  CategoryEditor: ({
    onRenameCategory,
    onMergeCategories,
    onSplitCategory,
  }: any) => (
    <div data-testid="category-editor">
      Category Editor
      <button onClick={() => onRenameCategory?.('cat1', 'Renamed')}>
        Trigger Rename
      </button>
      <button onClick={() => onMergeCategories?.(['cat1', 'cat2'], 'Merged')}>
        Trigger Merge
      </button>
      <button onClick={() => onSplitCategory?.('cat1', [])}>
        Trigger Split
      </button>
    </div>
  ),
}));

vi.mock('@/components/category/VideoAssignment', () => ({
  VideoAssignment: ({ onMoveVideo, onRemoveVideo }: any) => (
    <div data-testid="video-assignment">
      Video Assignment
      <button onClick={() => onMoveVideo?.('vid1', 'cat1', 'cat2')}>
        Trigger Move
      </button>
      <button onClick={() => onRemoveVideo?.('vid1', 'cat1')}>
        Trigger Remove
      </button>
    </div>
  ),
}));

describe('ReviewClient', () => {
  const mockCategories: CategorySuggestion[] = [
    {
      id: 'cat1',
      name: 'Technology',
      videoIds: ['vid1', 'vid2'],
      confidence: 0.9,
    },
    {
      id: 'cat2',
      name: 'Music',
      videoIds: ['vid3'],
      confidence: 0.85,
    },
  ];

  const mockVideos: Video[] = [
    {
      id: 'vid1',
      playlistItemId: 'item1',
      title: 'Tech Video 1',
      description: 'Description 1',
      tags: ['tech'],
      categoryId: '28',
      thumbnailUrl: 'https://example.com/thumb1.jpg',
      duration: 'PT10M',
      channelName: 'Tech Channel',
      channelCategory: 'Technology',
      publishedAt: '2024-01-01T00:00:00Z',
    },
    {
      id: 'vid2',
      playlistItemId: 'item2',
      title: 'Tech Video 2',
      description: 'Description 2',
      tags: ['tech'],
      categoryId: '28',
      thumbnailUrl: 'https://example.com/thumb2.jpg',
      duration: 'PT15M',
      channelName: 'Tech Channel',
      channelCategory: 'Technology',
      publishedAt: '2024-01-02T00:00:00Z',
    },
    {
      id: 'vid3',
      playlistItemId: 'item3',
      title: 'Music Video',
      description: 'Description 3',
      tags: ['music'],
      categoryId: '10',
      thumbnailUrl: 'https://example.com/thumb3.jpg',
      duration: 'PT5M',
      channelName: 'Music Channel',
      channelCategory: 'Music',
      publishedAt: '2024-01-03T00:00:00Z',
    },
  ];

  const mockPlaylists: Playlist[] = [
    {
      id: 'playlist-other',
      title: 'Other Playlist',
      description: 'Another playlist',
      thumbnailUrl: 'https://example.com/other-thumb.jpg',
      videoCount: 5,
      updatedAt: '2024-01-01T00:00:00Z',
      isWatchLater: false,
    },
    {
      id: 'playlist1',
      title: 'Watch Later',
      description: 'My watch later playlist',
      thumbnailUrl: 'https://example.com/playlist-thumb.jpg',
      videoCount: 3,
      updatedAt: '2024-01-01T00:00:00Z',
      isWatchLater: true,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().reset();

    useAppStore.setState({
      categories: mockCategories,
      videos: mockVideos,
      playlists: mockPlaylists,
      selectedPlaylistId: 'playlist1',
      activePreviewSession: null,
      currentSnapshot: null,
    });
  });

  describe('Requirement 6.1: Display CategoryList', () => {
    it('should display all suggested categories and selected playlist title from multiple playlists', () => {
      render(<ReviewClient />);

      expect(screen.getByText('Watch Later')).toBeInTheDocument();
      expect(screen.queryByText('Other Playlist')).not.toBeInTheDocument();
      expect(screen.getByText('Review & Edit Categories')).toBeInTheDocument();
      expect(screen.getByTestId('category-list')).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('should display fallback "Playlist" when selectedPlaylist is not found', () => {
      useAppStore.setState({ selectedPlaylistId: 'non-existent-id' });
      render(<ReviewClient />);

      expect(screen.getByText('Playlist')).toBeInTheDocument();
    });

    it('should show category statistics', () => {
      render(<ReviewClient />);

      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('Categories')).toBeInTheDocument();

      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('Videos Categorized')).toBeInTheDocument();
    });

    it('should redirect to analyze page and render nothing if no categories', async () => {
      const previewSessionModule = await import('@/lib/preview-session');
      const updateSpy = vi.spyOn(
        previewSessionModule,
        'updatePreviewSessionCategories',
      );
      useAppStore.setState({ categories: [] });

      const { container } = render(<ReviewClient />);

      expect(container.innerHTML).toBe('');
      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/analyze');
      });
      expect(updateSpy).not.toHaveBeenCalled();
      updateSpy.mockRestore();
    });
  });

  describe('Requirement 6.2: Enable category editing', () => {
    it('should show edit categories tab and wire rename, merge, and split actions from store', async () => {
      const user = userEvent.setup();
      const renameSpy = vi.fn();
      const mergeSpy = vi.fn();
      const splitSpy = vi.fn();
      useAppStore.setState({
        renameCategory: renameSpy,
        mergeCategories: mergeSpy,
        splitCategory: splitSpy,
      });

      render(<ReviewClient />);

      const editTab = screen.getByText('Edit Categories');
      await user.click(editTab);

      expect(screen.getByTestId('category-editor')).toBeInTheDocument();
      expect(screen.queryByTestId('category-list')).not.toBeInTheDocument();
      expect(screen.queryByTestId('video-assignment')).not.toBeInTheDocument();

      await user.click(screen.getByText('Trigger Rename'));
      expect(renameSpy).toHaveBeenCalledWith('cat1', 'Renamed');

      await user.click(screen.getByText('Trigger Merge'));
      expect(mergeSpy).toHaveBeenCalledWith(['cat1', 'cat2'], 'Merged');

      await user.click(screen.getByText('Trigger Split'));
      expect(splitSpy).toHaveBeenCalledWith('cat1', []);
    });
  });

  describe('Requirement 6.3 & 6.4: Enable video reassignment', () => {
    it('should show assign videos tab and wire moveVideo and removeVideoFromCategory actions from store', async () => {
      const user = userEvent.setup();
      const moveSpy = vi.fn();
      const removeSpy = vi.fn();
      useAppStore.setState({
        moveVideo: moveSpy,
        removeVideoFromCategory: removeSpy,
      });

      render(<ReviewClient />);

      const assignTab = screen.getByText('Assign Videos');
      await user.click(assignTab);

      expect(screen.getByTestId('video-assignment')).toBeInTheDocument();
      expect(screen.queryByTestId('category-list')).not.toBeInTheDocument();
      expect(screen.queryByTestId('category-editor')).not.toBeInTheDocument();

      await user.click(screen.getByText('Trigger Move'));
      expect(moveSpy).toHaveBeenCalledWith('vid1', 'cat1', 'cat2');

      await user.click(screen.getByText('Trigger Remove'));
      expect(removeSpy).toHaveBeenCalledWith('vid1', 'cat1');
    });
  });

  describe('Requirement 6.5: Execute Categorization button', () => {
    it('should show execute button', () => {
      render(<ReviewClient />);

      const executeButton = screen.getByRole('button', {
        name: /execute categorization/i,
      });
      expect(executeButton).toBeInTheDocument();
    });

    it('should navigate to execute page when clicked', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      const executeButton = screen.getByRole('button', {
        name: /execute categorization/i,
      });
      await user.click(executeButton);

      expect(mockPush).toHaveBeenCalledWith('/execute');
    });
  });

  describe('Tab Navigation', () => {
    it('should switch between tabs and update aria-current and active classes', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      const overviewBtn = screen.getByRole('button', { name: 'Overview' });
      const editBtn = screen.getByRole('button', { name: 'Edit Categories' });
      const assignBtn = screen.getByRole('button', { name: 'Assign Videos' });

      expect(screen.getByTestId('category-list')).toBeInTheDocument();
      expect(overviewBtn).toHaveAttribute('aria-current', 'page');
      expect(overviewBtn.className).toContain('border-blue-500 text-blue-600');
      expect(editBtn).not.toHaveAttribute('aria-current');
      expect(editBtn.className).toContain('border-transparent text-gray-500');
      expect(assignBtn).not.toHaveAttribute('aria-current');

      await user.click(editBtn);
      expect(screen.getByTestId('category-editor')).toBeInTheDocument();
      expect(editBtn).toHaveAttribute('aria-current', 'page');
      expect(overviewBtn).not.toHaveAttribute('aria-current');

      await user.click(assignBtn);
      expect(screen.getByTestId('video-assignment')).toBeInTheDocument();
      expect(assignBtn).toHaveAttribute('aria-current', 'page');
      expect(editBtn).not.toHaveAttribute('aria-current');

      await user.click(overviewBtn);
      expect(screen.getByTestId('category-list')).toBeInTheDocument();
      expect(overviewBtn).toHaveAttribute('aria-current', 'page');
    });
  });

  describe('Back Navigation', () => {
    it('should navigate back to analyze page', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      const backButton = screen.getByRole('button', {
        name: /back to analysis/i,
      });
      await user.click(backButton);

      expect(mockPush).toHaveBeenCalledWith('/analyze');
    });
  });

  describe('Uncategorized Videos', () => {
    it('should show uncategorized count and warning styling when videos are not in categories', () => {
      useAppStore.setState({
        categories: mockCategories,
        videos: [
          ...mockVideos,
          {
            id: 'vid4',
            playlistItemId: 'item4',
            title: 'Uncategorized Video',
            description: 'Description 4',
            tags: [],
            categoryId: '1',
            thumbnailUrl: 'https://example.com/thumb4.jpg',
            duration: 'PT8M',
            channelName: 'Random Channel',
            channelCategory: 'Other',
            publishedAt: '2024-01-04T00:00:00Z',
          },
        ],
      });

      render(<ReviewClient />);

      const uncategorizedCards = screen.getAllByText('1');
      expect(uncategorizedCards.length).toBeGreaterThan(0);
      const uncategorizedLabel = screen.getByText('Uncategorized');
      const card = uncategorizedLabel.closest('div.rounded-lg');
      expect(card?.className).toContain('border-amber-200 bg-amber-50');
    });

    it('should show zero uncategorized without warning styling when all videos are categorized', () => {
      render(<ReviewClient />);

      const uncategorizedLabel = screen.getByText('Uncategorized');
      const card = uncategorizedLabel.closest('div.rounded-lg');
      expect(card?.className).not.toContain('border-amber-200 bg-amber-50');
    });
  });

  describe('Sorting Preview Persistence & Drift Detection (C4, G2, G4)', () => {
    it('displays the AI Analysis Complete & Billed notice without BYOK wording (G4)', () => {
      render(<ReviewClient />);
      expect(
        screen.getByText(/AI Analysis Complete & Billed:/i),
      ).toBeInTheDocument();
      expect(screen.getByText(/zero additional LLM fees/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/billed to your provider/i),
      ).not.toBeInTheDocument();
    });

    it('synchronizes category modifications once per edit without an infinite write loop (C4)', async () => {
      const previewSessionModule = await import('@/lib/preview-session');
      const updateSpy = vi
        .spyOn(previewSessionModule, 'updatePreviewSessionCategories')
        .mockResolvedValue(null);

      useAppStore.setState({
        selectedPlaylistId: 'pl1',
        categories: mockCategories,
        videos: mockVideos,
        activePreviewSession: {
          playlistId: 'pl1',
          playlistTitle: 'Test Playlist',
          contentHash: 'hash-1',
          categories: [],
          videos: mockVideos,
          videosCount: 3,
          status: 'pending_review',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      });

      render(<ReviewClient />);

      await new Promise((r) => setTimeout(r, 750));

      expect(updateSpy).toHaveBeenCalledTimes(1);
      expect(updateSpy).toHaveBeenCalledWith('pl1', mockCategories);
      expect(useAppStore.getState().activePreviewSession?.categories).toEqual(
        mockCategories,
      );
      updateSpy.mockRestore();
    });

    it('should not update activePreviewSession when activePreviewSession playlistId does not match selectedPlaylistId', async () => {
      const previewSessionModule = await import('@/lib/preview-session');
      const updateSpy = vi
        .spyOn(previewSessionModule, 'updatePreviewSessionCategories')
        .mockResolvedValue(null);
      const setActiveSpy = vi.fn();

      useAppStore.setState({
        selectedPlaylistId: 'playlist1',
        categories: mockCategories,
        videos: mockVideos,
        setActivePreviewSession: setActiveSpy,
        activePreviewSession: {
          playlistId: 'playlist-other',
          playlistTitle: 'Other Playlist',
          contentHash: 'hash2',
          categories: [],
          videos: mockVideos,
          videosCount: 5,
          status: 'pending_review',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      });

      render(<ReviewClient />);

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith('playlist1', mockCategories);
      });
      expect(setActiveSpy).not.toHaveBeenCalled();
      updateSpy.mockRestore();
    });

    it('should log error when updatePreviewSessionCategories fails and clear timer on unmount', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const previewSessionModule = await import('@/lib/preview-session');
      const updateSpy = vi
        .spyOn(previewSessionModule, 'updatePreviewSessionCategories')
        .mockRejectedValueOnce(new Error('Sync failed'));

      const { unmount } = render(<ReviewClient />);

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          'Failed to auto-save categories to preview session:',
          expect.any(Error),
        );
      });

      unmount();
      updateSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    });

    it('displays playlist content drift warning when snapshot contentHash or videoCount differs, and supports dismissing or starting new analysis (G2)', async () => {
      const user = userEvent.setup();
      useAppStore.setState({
        selectedPlaylistId: 'playlist1',
        categories: mockCategories,
        videos: mockVideos,
        currentSnapshot: {
          playlistId: 'playlist1',
          playlistTitle: 'Watch Later',
          createdAt: '2026-01-02T00:00:00Z',
          videos: [],
          contentHash: 'new-hash-drifted',
        },
        activePreviewSession: {
          playlistId: 'playlist1',
          playlistTitle: 'Watch Later',
          contentHash: 'old-hash-original',
          categories: mockCategories,
          videos: mockVideos,
          videosCount: 3,
          status: 'pending_review',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      });

      const { unmount } = render(<ReviewClient />);

      expect(screen.getByTestId('content-drift-warning')).toBeInTheDocument();
      expect(
        screen.getByText(/Playlist Content Changed:/i),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', { name: /Start New Analysis/i }),
      );
      expect(mockPush).toHaveBeenCalledWith('/analyze');

      await user.click(
        screen.getByRole('button', { name: /Continue with Existing Preview/i }),
      );
      expect(
        screen.queryByTestId('content-drift-warning'),
      ).not.toBeInTheDocument();
      unmount();

      // Test videoCount drift when currentSnapshot is null
      useAppStore.setState({
        selectedPlaylistId: 'playlist1',
        currentSnapshot: null,
        activePreviewSession: {
          playlistId: 'playlist1',
          playlistTitle: 'Watch Later',
          contentHash: 'hash1',
          categories: mockCategories,
          videos: mockVideos,
          videosCount: 10, // differs from mockPlaylists[1].videoCount (3)
          status: 'pending_review',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      });

      render(<ReviewClient />);
      expect(screen.getByTestId('content-drift-warning')).toBeInTheDocument();
    });
  });
});
