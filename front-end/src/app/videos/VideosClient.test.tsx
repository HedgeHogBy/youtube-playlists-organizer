/**
 * Unit tests for VideosClient component
 * Requirements: 2.5, 2.7, 2.8, 4.1, 11.1, 11.2
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VideosClient } from './VideosClient';
import { useAppStore } from '@/store/useAppStore';
import type { Playlist, Video, PlaylistSnapshot } from '@/lib/types';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockCreatePlaylistSnapshot = vi.fn();
vi.mock('@/lib/backup', () => ({
  createPlaylistSnapshot: (...args: unknown[]) =>
    mockCreatePlaylistSnapshot(...args),
}));

const mockExtractVideoMetadataSimple = vi.fn();
vi.mock('@/lib/youtube', () => ({
  extractVideoMetadataSimple: (...args: unknown[]) =>
    mockExtractVideoMetadataSimple(...args),
}));

vi.mock('@/components/playlist/VideoPreview', () => ({
  VideoPreview: ({ videos }: { videos: Video[] }) => (
    <div data-testid="video-preview">Previewing {videos.length} videos</div>
  ),
}));

vi.mock('@/components/backup/SnapshotDownload', () => ({
  SnapshotDownload: ({
    onDownloadComplete,
    onDownloadError,
  }: {
    snapshot: PlaylistSnapshot;
    variant?: string;
    onDownloadComplete?: () => void;
    onDownloadError?: (err: Error) => void;
  }) => (
    <div data-testid="snapshot-download">
      <button
        data-testid="simulate-download-ok"
        onClick={() => onDownloadComplete?.()}
      >
        Download OK
      </button>
      <button
        data-testid="simulate-download-err"
        onClick={() => onDownloadError?.(new Error('Disk full'))}
      >
        Download Error
      </button>
    </div>
  ),
}));

const otherPlaylist: Playlist = {
  id: 'PL-OTHER',
  title: 'Other Playlist',
  description: 'Other videos',
  thumbnailUrl: 'https://example.com/other.jpg',
  videoCount: 5,
  updatedAt: '2026-01-01T00:00:00Z',
  isWatchLater: false,
};

const mockPlaylist: Playlist = {
  id: 'PL-1',
  title: 'Tech Watchlist',
  description: 'Tech videos',
  thumbnailUrl: 'https://example.com/thumb.jpg',
  videoCount: 2,
  updatedAt: '2026-01-01T00:00:00Z',
  isWatchLater: false,
};

const mockVideos: Video[] = [
  {
    id: 'v1',
    playlistItemId: 'pi-1',
    title: 'Video One',
    channelName: 'Channel One',
    channelCategory: 'Education',
    tags: [],
    categoryId: '27',
    description: 'Desc 1',
    thumbnailUrl: 'https://example.com/v1.jpg',
    publishedAt: '2026-01-01T00:00:00Z',
    duration: 'PT10M',
  },
  {
    id: 'v2',
    playlistItemId: 'pi-2',
    title: 'Video Two',
    channelName: 'Channel Two',
    channelCategory: 'Science',
    tags: [],
    categoryId: '28',
    description: 'Desc 2',
    thumbnailUrl: 'https://example.com/v2.jpg',
    publishedAt: '2026-01-02T00:00:00Z',
    duration: 'PT5M',
  },
];

const mockSnapshot: PlaylistSnapshot = {
  playlistId: 'PL-1',
  playlistTitle: 'Tech Watch Later',
  createdAt: '2026-01-01T00:00:00Z',
  contentHash: 'hash-123',
  videos: mockVideos.map((v, idx) => ({
    videoId: v.id,
    playlistItemId: v.playlistItemId,
    title: v.title,
    position: idx,
    metadata: {
      videoId: v.id,
      title: v.title,
      description: v.description,
      tags: v.tags,
      channelName: v.channelName,
      channelCategory: v.channelCategory,
    },
  })),
};

describe('VideosClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().reset();
    global.fetch = vi.fn();
    mockCreatePlaylistSnapshot.mockReturnValue(mockSnapshot);
    mockExtractVideoMetadataSimple.mockReturnValue(
      mockVideos.map((v) => ({
        videoId: v.id,
        title: v.title,
        channelName: v.channelName,
        channelCategory: v.channelCategory,
        tags: v.tags,
        description: v.description,
      })),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects to /dashboard when no playlist is selected', async () => {
    render(<VideosClient />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(mockCreatePlaylistSnapshot).not.toHaveBeenCalled();
  });

  it('displays loading state with progress calculation and fallback title when fetching videos', async () => {
    const { act } = await import('@testing-library/react');
    useAppStore.getState().setPlaylists([otherPlaylist, mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');
    useAppStore.getState().setVideosProgress(5, 5);

    let resolveFetch!: (val: unknown) => void;
    (global.fetch as ReturnType<typeof vi.fn>).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    render(<VideosClient />);

    expect(mockPush).not.toHaveBeenCalledWith('/dashboard');
    expect(screen.getByText('Tech Watchlist')).toBeInTheDocument();
    expect(
      screen.getByText('Fetching videos from your playlist'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fetching videos...')).toBeInTheDocument();

    expect(useAppStore.getState().videosProgress).toEqual({
      current: 0,
      total: 0,
    });
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('0 / 1')).toBeInTheDocument();

    act(() => {
      useAppStore.getState().setVideosProgress(3, 10);
    });
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByText('3 / 10')).toBeInTheDocument();

    act(() => {
      useAppStore
        .getState()
        .setPlaylists([otherPlaylist, { ...mockPlaylist, title: '' }]);
    });
    expect(screen.getByText('Loading Playlist...')).toBeInTheDocument();

    resolveFetch({
      ok: true,
      json: async () => ({ videos: [] }),
    });

    await waitFor(() => {
      expect(screen.getByText('This playlist is empty')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Playlist',
      );
    });
    expect(mockCreatePlaylistSnapshot).not.toHaveBeenCalled();
  });

  it('displays empty playlist state when playlist has 0 videos and navigates back on button click', async () => {
    const user = userEvent.setup();
    useAppStore.getState().setPlaylists([otherPlaylist, mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Tech Watchlist',
      );
      expect(screen.getByText('This playlist is empty')).toBeInTheDocument();
      expect(
        screen.getByText('There are no videos in this playlist to organize.'),
      ).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', { name: /Select Different Playlist/i }),
    );
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('fetches videos, creates snapshot, calculates tier estimates, and renders video preview', async () => {
    const user = userEvent.setup();
    useAppStore.getState().setPlaylists([otherPlaylist, mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    const tiersResponse = [
      {
        tier: 'fast',
        label: 'Fast',
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        available: true,
        estimate: {
          inputTokens: 500,
          outputTokens: 200,
          totalTokens: 700,
          estimatedCostUsd: 0.0012,
          model: 'gemini-2.5-flash',
          videoCount: 2,
          batchCount: 1,
          avgTokensPerVideo: 350,
        },
      },
      {
        tier: 'smart',
        label: 'Smart',
        provider: 'anthropic',
        model: 'claude-3-5-sonnet',
        available: false,
        estimate: null,
      },
    ];

    const expectedMetadata = mockVideos.map((v) => ({
      videoId: v.id,
      title: v.title,
      channelName: v.channelName,
      channelCategory: v.channelCategory,
      tags: v.tags,
      description: v.description,
    }));

    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ videos: mockVideos }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ tiers: tiersResponse, defaultTier: 'fast' }),
      });

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Tech Watchlist',
      );
      expect(
        screen.getByText('2 videos ready for analysis'),
      ).toBeInTheDocument();
    });

    expect(useAppStore.getState().videosProgress).toEqual({
      current: 2,
      total: 2,
    });

    expect(global.fetch).toHaveBeenCalledWith('/api/playlists/PL-1/videos', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(mockExtractVideoMetadataSimple).toHaveBeenCalledWith(mockVideos);
    expect(global.fetch).toHaveBeenCalledWith('/api/analyze/estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videos: expectedMetadata }),
    });

    await waitFor(() => {
      expect(
        screen.getByText('Categorization Cost Estimate'),
      ).toBeInTheDocument();
      expect(screen.getByText('Fast Tier')).toBeInTheDocument();
      expect(screen.getByText('$0.0012')).toBeInTheDocument();
      expect(screen.getByText('(~700 tokens)')).toBeInTheDocument();
      expect(screen.getByText('Smart Tier')).toBeInTheDocument();
      expect(screen.getAllByText('Unavailable')).toHaveLength(1);
      expect(
        screen.getByText('No credentials configured'),
      ).toBeInTheDocument();
    });

    expect(mockCreatePlaylistSnapshot).toHaveBeenCalledWith(
      mockPlaylist,
      mockVideos,
    );
    expect(useAppStore.getState().currentSnapshot).toEqual(mockSnapshot);

    expect(screen.getByText('Backup Your Playlist')).toBeInTheDocument();
    await user.click(screen.getByTestId('simulate-download-ok'));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    await user.click(screen.getByTestId('simulate-download-err'));
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Download error:',
      expect.any(Error),
    );

    await user.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(mockPush).toHaveBeenCalledWith('/dashboard');

    await user.click(
      screen.getByRole('button', { name: /Continue to Analysis/i }),
    );
    expect(mockPush).toHaveBeenCalledWith('/analyze');
  });

  it('does not refetch when videos exist, renders singular video count, and renders fallback title when title is empty', async () => {
    useAppStore
      .getState()
      .setPlaylists([otherPlaylist, { ...mockPlaylist, title: '' }]);
    useAppStore.getState().selectPlaylist('PL-1');
    useAppStore.getState().setVideos([mockVideos[0]]);
    useAppStore.getState().setTierEstimates([] as any);
    useAppStore.getState().setTokenEstimate({
      totalTokens: 500,
      estimatedCostUsd: 0.001,
      videosCount: 1,
      avgTokensPerVideo: 500,
    });

    render(<VideosClient />);

    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Playlist Videos',
    );
    expect(screen.getByText('1 video ready for analysis')).toBeInTheDocument();
  });

  it('renders fallback single tokenEstimate card and skips snapshot creation when snapshot already exists or selectedPlaylist is missing', () => {
    useAppStore.getState().setPlaylists([]);
    useAppStore.getState().selectPlaylist('PL-1');
    useAppStore.getState().setVideos(mockVideos);
    useAppStore.getState().setTierEstimates([] as any);
    useAppStore.getState().setSnapshot(mockSnapshot);
    useAppStore.getState().setTokenEstimate({
      totalTokens: 1500,
      estimatedCostUsd: 0.025,
      videosCount: 2,
      avgTokensPerVideo: 750,
    });

    render(<VideosClient />);

    expect(mockCreatePlaylistSnapshot).not.toHaveBeenCalled();
    expect(screen.getByText('Cost Estimate')).toBeInTheDocument();
    expect(screen.getByText('$0.0250')).toBeInTheDocument();
    expect(
      screen.getByText(/1,500 tokens \(~750 per video\)/),
    ).toBeInTheDocument();
  });

  it('does not create snapshot when currentSnapshot already exists even with selectedPlaylist present', () => {
    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');
    useAppStore.getState().setVideos(mockVideos);
    useAppStore.getState().setTierEstimates([] as any);
    useAppStore.getState().setSnapshot(mockSnapshot);
    useAppStore.getState().setTokenEstimate({
      totalTokens: 1500,
      estimatedCostUsd: 0.025,
      videosCount: 2,
      avgTokensPerVideo: 750,
    });

    render(<VideosClient />);

    expect(mockCreatePlaylistSnapshot).not.toHaveBeenCalled();
  });

  it('handles error response during fetchVideos, displays fallback title when empty, and retries when Retry button is clicked', async () => {
    const user = userEvent.setup();
    const { act } = await import('@testing-library/react');
    useAppStore
      .getState()
      .setPlaylists([otherPlaylist, { ...mockPlaylist, title: '' }]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ error: 'Quota exceeded for YouTube API' }),
    });

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Playlist',
      );
      expect(screen.getByText('Error Loading Videos')).toBeInTheDocument();
      expect(
        screen.getByText('Quota exceeded for YouTube API'),
      ).toBeInTheDocument();
    });

    act(() => {
      useAppStore.getState().setPlaylists([otherPlaylist, mockPlaylist]);
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tech Watchlist',
    );

    await user.click(
      screen.getByRole('button', { name: /Back to Dashboard/i }),
    );
    expect(mockPush).toHaveBeenCalledWith('/dashboard');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ videos: [] }),
    });

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('This playlist is empty')).toBeInTheDocument();
    });
  });

  it('clears error via handleRetry even when selectedPlaylistId is cleared, and refetches when selectedPlaylistId changes', async () => {
    const user = userEvent.setup();
    const { act } = await import('@testing-library/react');
    useAppStore.getState().setPlaylists([otherPlaylist, mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ error: 'First playlist failed' }),
    });

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByText('First playlist failed')).toBeInTheDocument();
    });

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ error: 'Second playlist failed' }),
    });

    act(() => {
      useAppStore.setState({ selectedPlaylistId: 'PL-OTHER' });
    });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/playlists/PL-OTHER/videos',
        expect.anything(),
      );
      expect(screen.getByText('Second playlist failed')).toBeInTheDocument();
    });

    act(() => {
      useAppStore.setState({ selectedPlaylistId: null });
    });

    const fetchCallsBefore = (global.fetch as ReturnType<typeof vi.fn>).mock
      .calls.length;
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(
      screen.queryByText('Second playlist failed'),
    ).not.toBeInTheDocument();
    expect(
      (global.fetch as ReturnType<typeof vi.fn>).mock.calls.length,
    ).toBe(fetchCallsBefore);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('does not show loading spinner when isLoading is true but videos are already populated', async () => {
    const user = userEvent.setup();
    const { act } = await import('@testing-library/react');
    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Error',
      json: async () => ({ error: 'Temporary error' }),
    });

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByText('Temporary error')).toBeInTheDocument();
    });

    act(() => {
      useAppStore.getState().setVideos(mockVideos);
      useAppStore.getState().setTierEstimates([] as any);
      useAppStore.getState().setSnapshot(mockSnapshot);
      useAppStore.getState().setTokenEstimate({
        totalTokens: 500,
        estimatedCostUsd: 0.001,
        videosCount: 2,
        avgTokensPerVideo: 250,
      });
    });

    let resolveRetry!: (val: unknown) => void;
    (global.fetch as ReturnType<typeof vi.fn>).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRetry = resolve;
      }),
    );

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(
      screen.queryByText('Fetching videos from your playlist'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('2 videos ready for analysis')).toBeInTheDocument();

    resolveRetry({
      ok: true,
      json: async () => ({ videos: mockVideos }),
    });
  });

  it('falls back to statusText when error response JSON fails to parse or has no error field', async () => {
    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
      json: async () => {
        throw new Error('Invalid JSON');
      },
    });

    render(<VideosClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Failed to fetch videos: Service Unavailable'),
      ).toBeInTheDocument();
    });
  });

  it('handles non-Error rejection in fetchVideos with default message', async () => {
    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      'plain string error',
    );

    render(<VideosClient />);

    await waitFor(() => {
      expect(screen.getByText('Failed to fetch videos')).toBeInTheDocument();
    });
  });

  it('handles non-ok response and thrown error in calculateCostEstimate and createSnapshot gracefully', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');

    mockCreatePlaylistSnapshot.mockImplementationOnce(() => {
      throw new Error('Snapshot creation failed');
    });

    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ videos: mockVideos }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

    render(<VideosClient />);

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to create snapshot:',
        expect.any(Error),
      );
      expect(useAppStore.getState().tokenEstimate).not.toBeNull();
    });
  });

  it('resolves selectedTier estimate when present, falls back to defaultTier when missing, and handles missing tiers safely', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    useAppStore.getState().setPlaylists([mockPlaylist]);
    useAppStore.getState().selectPlaylist('PL-1');
    useAppStore.getState().setSelectedTier('quality');

    const fastEstimate = {
      totalTokens: 150,
      estimatedCostUsd: 0.0005,
      videosCount: 2,
      avgTokensPerVideo: 75,
    };

    const qualityEstimate = {
      totalTokens: 300,
      estimatedCostUsd: 0.0025,
      videosCount: 2,
      avgTokensPerVideo: 150,
    };

    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ videos: mockVideos }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          tiers: [
            {
              tier: 'fast',
              label: 'Fast',
              available: true,
              estimate: fastEstimate,
            },
            {
              tier: 'quality',
              label: 'Quality',
              available: true,
              estimate: qualityEstimate,
            },
          ],
          defaultTier: 'fast',
        }),
      });

    const { unmount } = render(<VideosClient />);

    await waitFor(() => {
      expect(useAppStore.getState().tokenEstimate).toEqual(qualityEstimate);
    });
    expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
    unmount();

    // 2. selectedTier has no estimate -> falls back to defaultTier
    useAppStore.getState().setTokenEstimate(null as never);
    useAppStore.getState().setTierEstimates(null as never);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        tiers: [
          {
            tier: 'quality',
            label: 'Quality',
            available: false,
            estimate: null,
          },
          {
            tier: 'fast',
            label: 'Fast',
            available: true,
            estimate: fastEstimate,
          },
        ],
        defaultTier: 'fast',
      }),
    });

    const { unmount: unmount2 } = render(<VideosClient />);
    await waitFor(() => {
      expect(useAppStore.getState().tokenEstimate).toEqual(fastEstimate);
    });
    unmount2();

    // 3. Neither selectedTier nor defaultTier exists in data.tiers -> keeps client fallback tokenEstimate
    useAppStore.getState().setTokenEstimate(null as never);
    useAppStore.getState().setTierEstimates(null as never);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        tiers: [
          { tier: 'other', label: 'Other', available: false, estimate: null },
        ],
        defaultTier: 'nonexistent',
      }),
    });

    const { unmount: unmount3 } = render(<VideosClient />);
    await waitFor(() => {
      expect((useAppStore.getState().tierEstimates as any)?.tiers).toHaveLength(
        1,
      );
    });
    expect(useAppStore.getState().tokenEstimate).not.toBeNull();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    unmount3();

    // 4. Response without data.tiers -> does not throw
    useAppStore.getState().setTokenEstimate(null as never);
    useAppStore.getState().setTierEstimates(null as never);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const { unmount: unmount4 } = render(<VideosClient />);
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(5);
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    unmount4();

    // 5. Network exception in calculateCostEstimate
    useAppStore.getState().setTokenEstimate(null as never);
    useAppStore.getState().setTierEstimates(null as never);
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('Estimate network error'),
    );

    render(<VideosClient />);
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to calculate cost estimate:',
        expect.any(Error),
      );
    });
  });
});
