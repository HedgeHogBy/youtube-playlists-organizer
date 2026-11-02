/**
 * Tests for DashboardClient component
 * Requirements: 2.1, 2.2, 2.4, 2.8, 4.1, 4.2, 4.3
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

// Mock preview-session
const mockGetActivePreviewSessions = vi.fn().mockResolvedValue([]);
const mockDiscardPreviewSession = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/preview-session', () => ({
  getActivePreviewSessions: () => mockGetActivePreviewSessions(),
  discardPreviewSession: (...args: any[]) => mockDiscardPreviewSession(...args),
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
    mockGetActivePreviewSessions.mockResolvedValue([]);
    mockDiscardPreviewSession.mockResolvedValue(undefined);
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
    it('should allow selecting and deselecting a playlist', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const user = userEvent.setup();
      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      expect(
        screen.queryByText('Failed to load playlists'),
      ).not.toBeInTheDocument();

      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

      expect(useAppStore.getState().selectedPlaylistId).toBe('WL');

      await user.click(watchLaterCard);
      expect(useAppStore.getState().selectedPlaylistId).toBeNull();
    });

    it('should show Continue button when playlist is selected', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const user = userEvent.setup();
      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      expect(
        screen.queryByRole('button', { name: /Continue/i }),
      ).not.toBeInTheDocument();

      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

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

      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });

      const watchLaterCard = screen.getByRole('button', {
        name: /Watch Later \(Watch Later\), 42 videos/i,
      });
      await user.click(watchLaterCard);

      const continueButton = await screen.findByRole('button', {
        name: /Continue/i,
      });
      await user.click(continueButton);

      expect(mockPush).toHaveBeenCalledWith('/videos?playlistId=WL');
    });
  });

  describe('User hydration and store updates', () => {
    it('hydrates user on mount, ignores null user, and updates when user prop changes', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      const { rerender } = render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(useAppStore.getState().user).toEqual(mockUser);
        expect(useAppStore.getState().playlists).toEqual([]);
      });

      rerender(<DashboardClient user={null as unknown as User} />);
      expect(useAppStore.getState().user).toEqual(mockUser);

      const updatedUser: User = {
        ...mockUser,
        id: 'user-2',
        channelName: 'Updated Channel',
      };
      rerender(<DashboardClient user={updatedUser} />);
      await waitFor(() => {
        expect(useAppStore.getState().user).toEqual(updatedUser);
      });
    });
  });

  describe('Requirement 2.8: Error handling', () => {
    let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('should display error message and log error when fetch fails', async () => {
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
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error fetching playlists:',
        expect.any(Error),
      );
    });

    it('should fallback to default error message when error response JSON fails to parse', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error('Bad JSON');
        },
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByText('Failed to fetch playlists. Please try again.'),
        ).toBeInTheDocument();
      });
    });

    it('should fallback to unexpected error message when non-Error is thrown', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValue(
        'network down',
      );

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByText('An unexpected error occurred. Please try again.'),
        ).toBeInTheDocument();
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

    it('should call window.location.reload when Try Again button is clicked', async () => {
      const user = userEvent.setup();
      const reloadMock = vi.fn();
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { ...window.location, reload: reloadMock },
      });

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<DashboardClient user={mockUser} />);

      const retryBtn = await screen.findByRole('button', {
        name: /Try Again/i,
      });
      await user.click(retryBtn);

      expect(reloadMock).toHaveBeenCalledTimes(1);
    });

    it('clears previous error when refetching playlists on dependency change', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'First attempt failed' }),
      });

      const { rerender } = render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByText('First attempt failed')).toBeInTheDocument();
      });

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      const originalSetPlaylists = useAppStore.getState().setPlaylists;
      useAppStore.setState({ setPlaylists: (p) => originalSetPlaylists(p) });

      rerender(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.queryByText('First attempt failed'),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByText('Failed to load playlists'),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe('Loading state', () => {
    it('starts with isLoading=true on initial synchronous render before effects run', async () => {
      const { renderToString } = await import('react-dom/server');
      const html = renderToString(<DashboardClient user={mockUser} />);

      expect(html).toContain('aria-label="Loading playlists"');
      expect(html).not.toContain('No playlists found');
    });

    it('should show loading skeletons while fetching', async () => {
      let resolvePromise: (value: any) => void;
      const fetchPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      (global.fetch as ReturnType<typeof vi.fn>).mockReturnValueOnce(
        fetchPromise,
      );

      render(<DashboardClient user={mockUser} />);

      expect(
        screen.getByRole('status', { name: /Loading playlists/i }),
      ).toBeInTheDocument();

      resolvePromise!({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      await waitFor(() => {
        expect(
          screen.getByRole('listbox', { name: /Your playlists/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Requirements 4.1, 4.2, 4.3: Session resumption & Review Ready badges', () => {
    const mockPreviewSession = {
      playlistId: 'PL123',
      playlistTitle: 'My Playlist',
      contentHash: 'hash_123',
      videos: [],
      videosCount: 10,
      categories: [
        { id: 'c1', name: 'Cat 1', videoIds: ['v1'], confidence: 0.9 },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'pending_review' as const,
    };

    const secondPreviewSession = {
      playlistId: 'WL',
      playlistTitle: 'Watch Later',
      contentHash: 'hash_wl',
      videos: [],
      videosCount: 42,
      categories: [
        { id: 'c2', name: 'Cat 2', videoIds: ['v2'], confidence: 0.8 },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'pending_review' as const,
    };

    it('should query active preview sessions and render ResumePreviewBanner when present', async () => {
      mockGetActivePreviewSessions.mockResolvedValue([mockPreviewSession]);
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByTestId('resume-preview-banner')).toBeInTheDocument();
        expect(
          screen.getByText('Unfinished Sorting Preview'),
        ).toBeInTheDocument();
      });
    });

    it('should log error if loading active preview sessions fails', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      mockGetActivePreviewSessions.mockRejectedValueOnce(
        new Error('IDB read failed'),
      );
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          'Failed to load active preview sessions:',
          expect.any(Error),
        );
      });
    });

    it('should resume preview session into store and navigate to /review on resume click', async () => {
      const user = userEvent.setup();
      mockGetActivePreviewSessions.mockResolvedValue([mockPreviewSession]);
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByTestId('resume-review-button')).toBeInTheDocument();
      });

      await user.click(screen.getByTestId('resume-review-button'));

      expect(useAppStore.getState().selectedPlaylistId).toBe('PL123');
      expect(useAppStore.getState().categories).toEqual(
        mockPreviewSession.categories,
      );
      expect(mockPush).toHaveBeenCalledWith('/review');
    });

    it('should discard only the targeted preview session, clear store active session, and keep remaining sessions', async () => {
      const user = userEvent.setup();
      useAppStore.getState().loadPreviewSession(mockPreviewSession);
      expect(useAppStore.getState().activePreviewSession).not.toBeNull();

      mockGetActivePreviewSessions.mockResolvedValue([
        mockPreviewSession,
        secondPreviewSession,
      ]);
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByTestId('discard-preview-button'),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByTestId('discard-preview-button'));
      await user.click(screen.getByTestId('confirm-discard-button'));

      await waitFor(() => {
        expect(mockDiscardPreviewSession).toHaveBeenCalledWith('PL123');
        expect(useAppStore.getState().activePreviewSession).toBeNull();
        expect(screen.getByTestId('resume-preview-banner')).toBeInTheDocument();
      });

      await user.click(screen.getByTestId('discard-preview-button'));
      await user.click(screen.getByTestId('confirm-discard-button'));

      await waitFor(() => {
        expect(mockDiscardPreviewSession).toHaveBeenCalledWith('WL');
        expect(
          screen.queryByTestId('resume-preview-banner'),
        ).not.toBeInTheDocument();
      });
    });

    it('should log error when discarding preview session fails', async () => {
      const user = userEvent.setup();
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      mockGetActivePreviewSessions.mockResolvedValue([mockPreviewSession]);
      mockDiscardPreviewSession.mockRejectedValueOnce(
        new Error('IDB delete failed'),
      );
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(
          screen.getByTestId('discard-preview-button'),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByTestId('discard-preview-button'));
      await user.click(screen.getByTestId('confirm-discard-button'));

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          'Failed to discard preview session:',
          expect.any(Error),
        );
      });
    });

    it('should show "Review Ready" badge on playlist card matching active preview session', async () => {
      mockGetActivePreviewSessions.mockResolvedValue([mockPreviewSession]);
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({ playlists: mockPlaylists }),
      });

      render(<DashboardClient user={mockUser} />);

      await waitFor(() => {
        expect(screen.getByTestId('review-ready-badge')).toBeInTheDocument();
        expect(screen.getByText('Review Ready')).toBeInTheDocument();
      });
    });
  });
});
