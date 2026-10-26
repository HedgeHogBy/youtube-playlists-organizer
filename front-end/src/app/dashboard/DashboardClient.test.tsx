/**
 * Tests for DashboardClient component
 * Requirements: 2.1, 2.2, 2.4, 2.8
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardClient } from './DashboardClient';
import { useAppStore } from '@/store/useAppStore';
import type { Playlist, User } from '@/lib/types';

// Mock next/navigation
const mockPush = vi.fn();
const mockRouter = { push: mockPush };
vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

// Mock fetch
global.fetch = vi.fn();

describe('DashboardClient', () => {
  const mockUser: User = {
    id: 'mock-user-1',
    channelId: 'mock-channel-id',
    channelName: 'Mock User Channel',
    profilePicture: 'https://example.com/mock.jpg',
  };

  const mockPlaylists: Playlist[] = [
    {
      id: 'WL',
      title: 'Watch Later',
      description: 'Watch Later playlist',
      thumbnailUrl: 'https://example.com/thumb1.jpg',
      videoCount: 42,
      updatedAt: '2024-01-15T10:00:00Z',
      isWatchLater: true,
    },
    {
      id: 'PL123',
      title: 'My Playlist',
      description: 'Custom playlist',
      thumbnailUrl: 'https://example.com/thumb2.jpg',
      videoCount: 10,
      updatedAt: '2024-01-10T10:00:00Z',
      isWatchLater: false,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Requirement 2.1: Fetch and display playlists', () => {
    it('should fetch playlists on mount', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/playlists');
      });
    });

    it('should display playlists after successful fetch', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByRole('button', {
            name: /Watch Later \(Watch Later\), 42 videos/i,
          }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: /My Playlist, 10 videos/i }),
        ).toBeInTheDocument();
      });
    });

    it('should store playlists in Zustand store', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        const state = useAppStore.getState();
        expect(state.playlists).toEqual(mockPlaylists);
      });
    });
  });

  describe('Requirement 2.2: Handle empty state', () => {
    it('should display empty state when no playlists exist', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: [] }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByText('No playlists found')).toBeInTheDocument();
        expect(
          screen.getByText(/You don't have any playlists yet/i),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Requirement 2.4: Playlist selection and Continue button', () => {
    it('should allow selecting a playlist', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const user = userEvent.setup();
      render(<DashboardClient user={mockUser} />);

      // Wait for playlists to load by checking for the listbox
      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      // Click on Watch Later playlist
      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

      // Check that playlist is selected in store
      const state = useAppStore.getState();
      expect(state.selectedPlaylistId).toBe('WL');
    });

    it('should show Continue button when playlist is selected', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const user = userEvent.setup();
      render(<DashboardClient user={mockUser} />);

      // Wait for playlists to load
      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      // Initially, Continue button should not be visible
      expect(
        screen.queryByRole('button', { name: /Continue/i }),
      ).not.toBeInTheDocument();

      // Select a playlist
      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

      // Continue button should now be visible
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /Continue/i }),
        ).toBeInTheDocument();
      });
    });

    it('should navigate to videos page when Continue is clicked', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const user = userEvent.setup();
      render(<DashboardClient user={mockUser} />);

      // Wait for playlists to load
      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      // Select a playlist
      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

      // Click Continue
      const continueButton = await screen.findByRole('button', {
        name: /Continue/i,
      });
      await user.click(continueButton);

      // Should navigate to videos page with playlist ID
      expect(mockPush).toHaveBeenCalledWith('/videos?playlistId=WL');
    });
  });

  describe('Requirement 2.8: Error handling', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('should display error message when fetch fails', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByText('Failed to load playlists'),
        ).toBeInTheDocument();
        expect(screen.getByText('Server error')).toBeInTheDocument();
      });
    });

    it('should redirect to landing page on 401 error', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Unauthorized' }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });

    it('should show retry button on error', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /Try Again/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Loading state', () => {
    it('should show loading skeletons while fetching', async () => {
      let resolvePromise: (value: any) => void;
      const fetchPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      (global.fetch as ReturnType<typeof vi.fn>).mockReturnValueOnce(
        fetchPromise,
      );

      render(<DashboardClient user={mockUser} />);

      // Should show loading state
      expect(
        screen.getByRole('status', { name: /Loading playlists/i }),
      ).toBeInTheDocument();

      // Resolve the promise
      resolvePromise!({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      // Wait for playlists to load
      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Requirements 4.1, 4.2, 4.3: Preview Session Resumption & Discard', () => {
    beforeEach(() => {
      window.localStorage.clear();
    });

    it('renders ResumePreviewBanner and Review Ready badge when an active preview session exists, and supports resume & discard', async () => {
      const user = userEvent.setup();
      const { savePreviewSession } = await import('@/lib/preview-session');

      await savePreviewSession({
        playlistId: 'PL123',
        playlistTitle: 'My Playlist',
        videos: [
          {
            id: 'v1',
            playlistItemId: 'pi1',
            title: 'Vid 1',
            description: '',
            tags: [],
            categoryId: '1',
            thumbnailUrl: '',
            duration: 'PT5M',
            channelName: 'Ch',
            channelCategory: 'Tech',
            publishedAt: '2026-01-01',
          },
        ],
        categories: [
          {
            id: 'c1',
            name: 'Tech',
            videoIds: ['v1'],
            confidence: 0.9,
          },
        ],
        contentHash: 'hash-pl123',
        tier: 'fast',
        model: 'gemini-3.8-flash',
      });

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByTestId('resume-preview-banner')).toBeInTheDocument();
      });

      expect(screen.getByTestId('review-ready-badge')).toBeInTheDocument();

      // Click Resume Review
      await user.click(screen.getByTestId('resume-review-button'));
      expect(mockPush).toHaveBeenCalledWith('/review');
      expect(useAppStore.getState().selectedPlaylistId).toBe('PL123');

      // Click Discard -> confirm discard
      await user.click(screen.getByTestId('discard-preview-button'));
      await user.click(screen.getByTestId('confirm-discard-button'));

      await waitFor(() => {
        expect(
          screen.queryByTestId('resume-preview-banner'),
        ).not.toBeInTheDocument();
      });
    });
  });
});
