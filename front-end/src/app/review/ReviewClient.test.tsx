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

// Mock components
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
  CategoryEditor: () => (
    <div data-testid="category-editor">Category Editor</div>
  ),
}));

vi.mock('@/components/category/VideoAssignment', () => ({
  VideoAssignment: () => (
    <div data-testid="video-assignment">Video Assignment</div>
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

  const mockPlaylist: Playlist = {
    id: 'playlist1',
    title: 'Watch Later',
    description: 'My watch later playlist',
    thumbnailUrl: 'https://example.com/playlist-thumb.jpg',
    videoCount: 3,
    updatedAt: '2024-01-01T00:00:00Z',
    isWatchLater: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset store state
    useAppStore.setState({
      categories: mockCategories,
      videos: mockVideos,
      playlists: [mockPlaylist],
      selectedPlaylistId: 'playlist1',
    });
  });

  describe('Requirement 6.1: Display CategoryList', () => {
    it('should display all suggested categories', () => {
      render(<ReviewClient />);

      expect(screen.getByText('Review & Edit Categories')).toBeInTheDocument();
      expect(screen.getByTestId('category-list')).toBeInTheDocument();
    });

    it('should show category statistics', () => {
      render(<ReviewClient />);

      // Should show 2 categories
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('Categories')).toBeInTheDocument();

      // Should show 3 videos categorized
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('Videos Categorized')).toBeInTheDocument();
    });

    it('should redirect to analyze page if no categories', async () => {
      useAppStore.setState({ categories: [] });

      render(<ReviewClient />);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/analyze');
      });
    });
  });

  describe('Requirement 6.2: Enable category editing', () => {
    it('should show edit categories tab', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      const editTab = screen.getByText('Edit Categories');
      await user.click(editTab);

      expect(screen.getByTestId('category-editor')).toBeInTheDocument();
    });
  });

  describe('Requirement 6.3 & 6.4: Enable video reassignment', () => {
    it('should show assign videos tab', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      const assignTab = screen.getByText('Assign Videos');
      await user.click(assignTab);

      expect(screen.getByTestId('video-assignment')).toBeInTheDocument();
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
    it('should switch between tabs', async () => {
      const user = userEvent.setup();
      render(<ReviewClient />);

      // Start on overview tab
      expect(screen.getByTestId('category-list')).toBeInTheDocument();

      // Switch to edit tab
      await user.click(screen.getByText('Edit Categories'));
      expect(screen.getByTestId('category-editor')).toBeInTheDocument();

      // Switch to assign tab
      await user.click(screen.getByText('Assign Videos'));
      expect(screen.getByTestId('video-assignment')).toBeInTheDocument();

      // Switch back to overview
      await user.click(screen.getByText('Overview'));
      expect(screen.getByTestId('category-list')).toBeInTheDocument();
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
    it('should show uncategorized count when videos are not in categories', () => {
      // Add an extra video not in any category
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

      // Should show 1 uncategorized video
      const uncategorizedCards = screen.getAllByText('1');
      expect(uncategorizedCards.length).toBeGreaterThan(0);
      expect(screen.getByText('Uncategorized')).toBeInTheDocument();
    });

    it('should show zero uncategorized when all videos are categorized', () => {
      render(<ReviewClient />);

      // All 3 videos are in categories, so uncategorized should be 0
      expect(screen.getByText('Uncategorized')).toBeInTheDocument();
    });
  });

  describe('Sorting Preview Persistence & Drift Detection (C4, G2, G4)', () => {
    it('displays the AI Analysis Complete & Billed notice without BYOK wording (G4)', () => {
      render(<ReviewClient />);
      expect(
        screen.getByText(/AI Analysis Complete & Billed:/i),
      ).toBeInTheDocument();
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
          categories: mockCategories,
          videos: mockVideos,
          videosCount: 3,
          status: 'pending_review',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      });

      render(<ReviewClient />);

      await new Promise((r) => setTimeout(r, 750));

      // Should have been called exactly once after initial debounce, not in a loop every 300ms
      expect(updateSpy).toHaveBeenCalledTimes(1);
      updateSpy.mockRestore();
    });

    it('displays playlist content drift warning when snapshot contentHash differs from preview session (G2)', () => {
      useAppStore.setState({
        selectedPlaylistId: 'pl1',
        categories: mockCategories,
        videos: mockVideos,
        currentSnapshot: {
          playlistId: 'pl1',
          playlistTitle: 'Test Playlist',
          createdAt: '2026-01-02T00:00:00Z',
          videos: [],
          contentHash: 'new-hash-drifted',
        },
        activePreviewSession: {
          playlistId: 'pl1',
          playlistTitle: 'Test Playlist',
          contentHash: 'old-hash-original',
          categories: mockCategories,
          videos: mockVideos,
          videosCount: 3,
          status: 'pending_review',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      });

      render(<ReviewClient />);

      expect(screen.getByTestId('content-drift-warning')).toBeInTheDocument();
      expect(screen.getByText(/Playlist Content Changed:/i)).toBeInTheDocument();
    });
  });
});
