import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { AnalyzeClient } from './AnalyzeClient';
import { useAppStore } from '@/store/useAppStore';
import * as previewSessionModule from '@/lib/preview-session';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock('@/lib/preview-session', () => ({
  getPreviewSession: vi.fn(),
  savePreviewSession: vi.fn(),
}));

describe('AnalyzeClient Component', () => {
  const mockVideos = [
    {
      id: 'v1',
      playlistItemId: 'pi1',
      title: 'Video 1',
      description: 'Desc 1',
      tags: ['tag1'],
      categoryId: 'cat1',
      thumbnailUrl: 'http://thumb1',
      duration: 'PT5M',
      channelName: 'Channel 1',
      channelCategory: 'Gaming',
      publishedAt: '2026-01-01',
    },
  ];

  const mockSnapshot = {
    playlistId: 'p1',
    playlistTitle: 'Playlist 1',
    createdAt: '2026-01-01',
    videos: [],
    contentHash: 'hash-123',
  };

  const mockTiers = [
    {
      tier: 'fast' as const,
      label: 'Fast',
      description: 'Quick categorization',
      available: true,
      providerId: 'google',
      model: 'gemini-3.8-flash',
      estimate: {
        totalTokens: 500,
        estimatedCostUsd: 0.0011,
        videosCount: 1,
        avgTokensPerVideo: 500,
      },
    },
    {
      tier: 'quality' as const,
      label: 'High Quality',
      description: 'Deeper categorization',
      available: true,
      providerId: 'anthropic',
      model: 'claude-sonnet-5-5',
      estimate: {
        totalTokens: 500,
        estimatedCostUsd: 0.0035,
        videosCount: 1,
        avgTokensPerVideo: 500,
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().reset();
    useAppStore.setState({
      selectedPlaylistId: 'p1',
      playlists: [
        {
          id: 'p-other',
          title: 'Other Playlist',
          description: '',
          thumbnailUrl: '',
          videoCount: 5,
          updatedAt: '',
          isWatchLater: false,
        },
        {
          id: 'p1',
          title: 'Playlist 1',
          description: '',
          thumbnailUrl: '',
          videoCount: 1,
          updatedAt: '',
          isWatchLater: false,
        },
      ],
      videos: mockVideos,
      currentSnapshot: mockSnapshot,
      selectedTier: 'fast',
      tierEstimates: mockTiers as any,
    });
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue(null as any);
  });

  it('renders tier selection and gates start button on cost authorization', async () => {
    render(<AnalyzeClient />);

    expect(screen.getByText('AI Video Categorization')).toBeInTheDocument();
    expect(screen.getByText('Fast')).toBeInTheDocument();
    expect(screen.getByText('High Quality')).toBeInTheDocument();

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    expect(startButton).toBeDisabled();

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    await act(async () => {
      fireEvent.click(checkbox);
    });

    expect(startButton).not.toBeDisabled();
  });

  it('sends selected tier and NO apiKey in categorize request', async () => {
    let capturedBody: any = null;
    let capturedHeaders: any = null;
    let capturedMethod: any = null;
    const savedSessionMock = {
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [{ id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 }],
      videosCount: 1,
      status: 'pending_review' as const,
      tier: 'fast' as const,
      model: 'gemini-3.8-flash',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      llmBilled: true,
    };
    vi.mocked(previewSessionModule.savePreviewSession).mockResolvedValueOnce(savedSessionMock);

    global.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('/api/analyze/categorize')) {
        capturedMethod = init?.method;
        capturedHeaders = init?.headers;
        capturedBody = JSON.parse(init?.body as string);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              categories: [{ id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 }],
              failedVideoIds: [],
              failedVideos: [],
              totalVideos: 1,
              categorizedCount: 1,
              provider: 'google',
              tier: 'fast',
              model: 'gemini-3.8-flash',
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<AnalyzeClient />);

    expect(global.fetch).not.toHaveBeenCalled();

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    fireEvent.click(checkbox);

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(capturedBody).not.toBeNull();
    });

    expect(capturedMethod).toBe('POST');
    expect(capturedHeaders).toEqual({ 'Content-Type': 'application/json' });
    expect(capturedBody.tier).toBe('fast');
    expect(capturedBody.costConfirmed).toBe(false);
    expect(capturedBody.apiKey).toBeUndefined();
    expect(capturedBody).not.toHaveProperty('apiKey');
    expect(mockPush).toHaveBeenCalledWith('/review');

    expect(previewSessionModule.savePreviewSession).toHaveBeenCalledWith(
      expect.objectContaining({
        playlistId: 'p1',
        playlistTitle: 'Playlist 1',
        contentHash: 'hash-123',
        categories: [{ id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 }],
        tier: 'fast',
        model: 'gemini-3.8-flash',
        tokenEstimate: mockTiers[0].estimate,
      })
    );
    expect(useAppStore.getState().activePreviewSession).toEqual(savedSessionMock);
    expect(useAppStore.getState().analysisProgress).toEqual({ current: 1, total: 1 });
    expect(useAppStore.getState().analysisLoading).toBe(false);
  });

  it('detects existing preview session and prompts double-charge prevention', async () => {
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [{ id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 }],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: 'fast',
      model: 'gemini-3.8-flash',
      llmBilled: true,
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(screen.getByText('Saved Sorting Preview Found')).toBeInTheDocument();
    });

    expect(screen.getByText(/using the Fast tier/i)).toBeInTheDocument();

    const bannerResumeBtn = screen.getByRole('button', { name: /^Resume Preview$/i });
    fireEvent.click(bannerResumeBtn);

    expect(useAppStore.getState().categories).toEqual([
      { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
    ]);
    expect(mockPush).toHaveBeenCalledWith('/review');

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    expect(
      screen.getByText('I authorize an estimated $0.0011 for the Fast tier')
    ).toBeInTheDocument();
    fireEvent.click(checkbox);

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    fireEvent.click(startButton);

    expect(screen.getByText('Prevent Duplicate LLM Charges')).toBeInTheDocument();
    expect(screen.getByText(/analyzed using the Fast tier/i)).toBeInTheDocument();
    expect(
      screen.getByText(/incur estimated charges of \$0\.0011 for the Fast tier/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Resume Existing Preview \(Free\)/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-Analyze Anyway/i })).toBeInTheDocument();
  });

  it('handles TIER_UNAVAILABLE error with friendly message', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/analyze/categorize')) {
        return Promise.resolve({
          ok: false,
          status: 503,
          json: () =>
            Promise.resolve({
              error: 'TIER_UNAVAILABLE',
              message: 'Tier unavailable',
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<AnalyzeClient />);

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    fireEvent.click(checkbox);

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(
        screen.getByText(
          /The selected categorization tier is currently unavailable/i
        )
      ).toBeInTheDocument();
    });
  });

  it('handles LLM_UNAVAILABLE error with friendly message', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: 'LLM_UNAVAILABLE' }),
    });

    render(<AnalyzeClient />);

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'The AI categorization service is temporarily unavailable. Please try again or switch to another tier.'
        )
      ).toBeInTheDocument();
    });
  });

  it('sends costConfirmed=true on the first click of Confirm and Proceed (C3)', async () => {
    const capturedBodies: any[] = [];
    global.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const parsed = JSON.parse(init?.body as string);
      capturedBodies.push(parsed);
      if (capturedBodies.length === 1) {
        return Promise.resolve({
          ok: false,
          status: 402,
          json: async () => ({
            requiresConfirmation: true,
            message: 'Estimated cost exceeds threshold. Please confirm.',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          categories: [{ id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 }],
          failedVideoIds: [],
          failedVideos: [],
          totalVideos: 1,
          categorizedCount: 1,
          provider: 'google',
          tier: 'fast',
          model: 'gemini-3.8-flash',
        }),
      });
    });

    render(<AnalyzeClient />);

    const checkbox = screen.getByRole('checkbox', { name: /I authorize an estimated/i });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(screen.getByText('Cost Confirmation Required')).toBeInTheDocument();
    });
    expect(capturedBodies).toHaveLength(1);
    expect(capturedBodies[0].costConfirmed).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Confirm and Proceed/i }));

    await waitFor(() => {
      expect(capturedBodies).toHaveLength(2);
      expect(capturedBodies[1].costConfirmed).toBe(true);
      expect(mockPush).toHaveBeenCalledWith('/review');
    });
  });

  it('displays unknown tier for legacy preview session without a tier (G3)', async () => {
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [{ id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 }],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: null,
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(screen.getByText('Saved Sorting Preview Found')).toBeInTheDocument();
    });

    expect(screen.getByText(/using the unknown tier/i)).toBeInTheDocument();
  });
});
