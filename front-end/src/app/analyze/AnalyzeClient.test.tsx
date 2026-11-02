import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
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
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue(
      null as any,
    );
  });

  it('renders tier selection and gates start button on cost authorization', async () => {
    render(<AnalyzeClient />);

    expect(screen.getByText('AI Video Categorization')).toBeInTheDocument();
    expect(screen.getByText('Fast')).toBeInTheDocument();
    expect(screen.getByText('High Quality')).toBeInTheDocument();

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    expect(startButton).toBeDisabled();

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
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
      categories: [
        { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      status: 'pending_review' as const,
      tier: 'fast' as const,
      model: 'gemini-3.8-flash',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      llmBilled: true,
    };
    vi.mocked(previewSessionModule.savePreviewSession).mockResolvedValueOnce(
      savedSessionMock,
    );

    global.fetch = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/api/analyze/categorize')) {
          capturedMethod = init?.method;
          capturedHeaders = init?.headers;
          capturedBody = JSON.parse(init?.body as string);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                categories: [
                  {
                    id: 'c1',
                    name: 'Gaming',
                    videoIds: ['v1'],
                    confidence: 0.9,
                  },
                ],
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

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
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
        categories: [
          { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
        ],
        tier: 'fast',
        model: 'gemini-3.8-flash',
        tokenEstimate: mockTiers[0].estimate,
      }),
    );
    expect(useAppStore.getState().activePreviewSession).toEqual(
      savedSessionMock,
    );
    expect(useAppStore.getState().analysisProgress).toEqual({
      current: 1,
      total: 1,
    });
    expect(useAppStore.getState().analysisLoading).toBe(false);
  });

  it('detects existing preview session and prompts double-charge prevention', async () => {
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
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
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/using the Fast tier/i)).toBeInTheDocument();

    const bannerResumeBtn = screen.getByRole('button', {
      name: /^Resume Preview$/i,
    });
    fireEvent.click(bannerResumeBtn);

    expect(useAppStore.getState().categories).toEqual([
      { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
    ]);
    expect(mockPush).toHaveBeenCalledWith('/review');

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    expect(
      screen.getByText('I authorize an estimated $0.0011 for the Fast tier'),
    ).toBeInTheDocument();
    fireEvent.click(checkbox);

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    fireEvent.click(startButton);

    expect(
      screen.getByText('Prevent Duplicate LLM Charges'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/analyzed using the Fast tier/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /incur estimated charges of \$0\.0011 for the Fast tier/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Resume Existing Preview \(Free\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Re-Analyze Anyway/i }),
    ).toBeInTheDocument();
  });

  it('displays quality tier label in existing preview banner when session tier is quality and falls back to store videos when session videos are empty', async () => {
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: [],
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: 'quality',
      model: 'claude-sonnet-5-5',
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(/using the High Quality tier/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Resume Preview$/i }));
    expect(useAppStore.getState().videos).toEqual(mockVideos);
    expect(mockPush).toHaveBeenCalledWith('/review');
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

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);

    const startButton = screen.getByRole('button', { name: /Start Analysis/i });
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(
        screen.getByText(
          /The selected categorization tier is currently unavailable/i,
        ),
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

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'The AI categorization service is temporarily unavailable. Please try again or switch to another tier.',
        ),
      ).toBeInTheDocument();
    });
  });

  it('sends costConfirmed=true on the first click of Confirm and Proceed (C3)', async () => {
    const capturedBodies: any[] = [];
    global.fetch = vi
      .fn()
      .mockImplementation((_url: string, init?: RequestInit) => {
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
            categories: [
              { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
            ],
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

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
    });
    expect(capturedBodies).toHaveLength(1);
    expect(capturedBodies[0].costConfirmed).toBe(false);

    fireEvent.click(
      screen.getByRole('button', { name: /Confirm and Proceed/i }),
    );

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
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: null,
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/using the unknown tier/i)).toBeInTheDocument();
  });

  it('redirects to /dashboard when selectedPlaylistId is missing or videos becomes empty, and does not redirect when valid', () => {
    const { unmount: unmountValid } = render(<AnalyzeClient />);
    expect(mockPush).not.toHaveBeenCalledWith('/dashboard');

    act(() => {
      useAppStore.setState({ videos: [] });
    });
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    unmountValid();

    mockPush.mockClear();
    useAppStore.setState({ selectedPlaylistId: null, videos: mockVideos });
    const { unmount } = render(<AnalyzeClient />);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    unmount();

    mockPush.mockClear();
    global.fetch = vi.fn();
    useAppStore.setState({
      selectedPlaylistId: 'p1',
      videos: [],
      tierEstimates: [] as any,
    });
    render(<AnalyzeClient />);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    expect(global.fetch).not.toHaveBeenCalled();

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ tiers: mockTiers }),
    });
    act(() => {
      useAppStore.setState({ videos: mockVideos });
    });
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/analyze/estimate',
      expect.anything(),
    );
  });

  it('fetches tier estimates when tierEstimates is empty, ignores non-ok or missing tiers, and enables checkbox/start button while estimates are empty or null', async () => {
    const youtubeModule = await import('@/lib/youtube');
    const extractSpy = vi.spyOn(youtubeModule, 'extractVideoMetadataSimple');

    // 1. Non-ok response from /api/analyze/estimate -> does not set tierEstimates
    useAppStore.setState({ tierEstimates: [] as any });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ tiers: mockTiers }),
    });

    const { unmount: unmount1 } = render(<AnalyzeClient />);
    expect(
      screen.getByText('Loading available categorization tiers...'),
    ).toBeInTheDocument();

    const checkboxEmpty = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    const startBtnEmpty = screen.getByRole('button', {
      name: /Start Analysis/i,
    });
    expect(checkboxEmpty).not.toBeDisabled();
    fireEvent.click(checkboxEmpty);
    expect(startBtnEmpty).not.toBeDisabled();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
    expect(useAppStore.getState().tierEstimates).toEqual([]);
    unmount1();

    // 2. Response ok but without data.tiers, and tierEstimates is null
    useAppStore.setState({ tierEstimates: null as any });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    const { unmount: unmount2 } = render(<AnalyzeClient />);
    const checkboxNull = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    const startBtnNull = screen.getByRole('button', {
      name: /Start Analysis/i,
    });
    expect(checkboxNull).not.toBeDisabled();
    fireEvent.click(checkboxNull);
    expect(startBtnNull).not.toBeDisabled();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
    expect(useAppStore.getState().tierEstimates).toBeNull();
    unmount2();

    // 3. Valid response with tiers (TierEstimatesResponse object)
    useAppStore.setState({
      tierEstimates: {
        tiers: [] as any,
        defaultTier: 'fast',
        thresholdUsd: 1.0,
      },
    });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ tiers: mockTiers, defaultTier: 'fast' }),
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(extractSpy).toHaveBeenCalledWith(mockVideos, {
        logMissingFields: false,
      });
      expect(global.fetch).toHaveBeenCalledWith('/api/analyze/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('"videoId":"v1"'),
      });
      expect(useAppStore.getState().tierEstimates).toEqual({
        tiers: mockTiers,
        defaultTier: 'fast',
      });
    });

    extractSpy.mockRestore();
  });

  it('handles 402 Payment Required with requiresConfirmation, allows cancelling or confirming cost, and verifies 30-day cache TTL', async () => {
    const youtubeModule = await import('@/lib/youtube');
    const extractSpy = vi.spyOn(youtubeModule, 'extractVideoMetadataSimple');
    const setLoadingSpy = vi.spyOn(
      useAppStore.getState(),
      'setAnalysisLoading',
    );
    useAppStore.setState({
      setAnalysisLoading: setLoadingSpy,
      analysisProgress: { current: 9, total: 9 },
    });

    let callCount = 0;
    let secondCallBody: any = null;
    let thirdCallBody: any = null;

    global.fetch = vi
      .fn()
      .mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/api/analyze/categorize')) {
          callCount++;
          if (callCount === 1) {
            return Promise.resolve({
              ok: false,
              status: 402,
              json: async () => ({
                requiresConfirmation: true,
                message:
                  'Playlist cost exceeds $0.05 threshold. Please confirm.',
              }),
            });
          }
          if (callCount === 2) {
            secondCallBody = JSON.parse(init?.body as string);
            return Promise.resolve({
              ok: false,
              status: 500,
              json: async () => ({
                requiresConfirmation: true,
                message: 'Temporary error after confirm',
              }),
            });
          }
          thirdCallBody = JSON.parse(init?.body as string);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              categories: [
                { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
              ],
              tier: 'fast',
              model: 'gemini-3.8-flash',
            }),
          });
        }
        return Promise.resolve({ ok: true, json: async () => ({}) });
      });

    render(<AnalyzeClient />);

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Playlist cost exceeds $0.05 threshold. Please confirm.',
        ),
      ).toBeInTheDocument();
    });
    expect(useAppStore.getState().analysisProgress).toEqual({
      current: 0,
      total: 1,
    });
    expect(extractSpy).toHaveBeenCalledWith(mockVideos, {
      logMissingFields: false,
    });
    expect(setLoadingSpy.mock.calls).toEqual([[true], [false], [false]]);

    expect(screen.queryByText('Analysis Error')).not.toBeInTheDocument();

    // Test Cancel on Cost Confirmation card first
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(
      screen.queryByText('Cost Confirmation Required'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        'Playlist cost exceeds $0.05 threshold. Please confirm.',
      ),
    ).not.toBeInTheDocument();

    // Trigger 402 again and click Confirm and Proceed
    callCount = 0;
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
    });

    setLoadingSpy.mockClear();
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm and Proceed/i }),
    );

    await waitFor(() => {
      expect(secondCallBody).not.toBeNull();
      expect(
        screen.queryByText('Cost Confirmation Required'),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText('Temporary error after confirm'),
      ).toBeInTheDocument();
    });
    expect(secondCallBody.costConfirmed).toBe(true);
    expect(setLoadingSpy.mock.calls).toEqual([[true], [false], [false]]);

    act(() => {
      useAppStore.setState({
        playlists: [
          {
            id: 'p1',
            title: 'Updated Playlist 1',
            description: '',
            thumbnailUrl: '',
            videoCount: 1,
            updatedAt: '',
            isWatchLater: false,
          },
        ],
      });
    });

    const beforeMs = Date.now();
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    await waitFor(() => {
      expect(thirdCallBody).not.toBeNull();
      expect(mockPush).toHaveBeenCalledWith('/review');
    });

    expect(thirdCallBody.costConfirmed).toBe(true);
    expect(
      screen.queryByText('Temporary error after confirm'),
    ).not.toBeInTheDocument();
    expect(useAppStore.getState().categories).toEqual([
      { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
    ]);
    expect(previewSessionModule.savePreviewSession).toHaveBeenCalledWith(
      expect.objectContaining({
        playlistTitle: 'Updated Playlist 1',
      }),
    );

    const afterMs = Date.now();
    const cached = useAppStore.getState().getCachedAnalysis('p1', 'hash-123');
    expect(cached).toBeDefined();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiresMs = new Date(cached!.expiresAt).getTime();
    expect(expiresMs).toBeGreaterThanOrEqual(beforeMs + thirtyDaysMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(afterMs + thirtyDaysMs + 1000);

    extractSpy.mockRestore();
  });

  it('treats 402 without requiresConfirmation as normal error and covers early validation guards in handleStartAnalysis', async () => {
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: 'fast',
    });

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({
        requiresConfirmation: false,
        message: '402 without confirmation flag',
      }),
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);

    // 1. Open double-charge dialog, then uncheck costAuthorized before clicking Re-Analyze Anyway -> triggers !costAuthorized guard
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    expect(
      screen.getByText('Prevent Duplicate LLM Charges'),
    ).toBeInTheDocument();

    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Re-Analyze Anyway/i }));

    expect(
      screen.queryByText('Prevent Duplicate LLM Charges'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Please authorize the estimated cost before starting analysis.',
      ),
    ).toBeInTheDocument();

    // 2. Trigger 402 with requiresConfirmation: true so Confirm and Proceed button is rendered, then test !selectedTier and !isSelectedTierAvailable guards
    fireEvent.click(checkbox);
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({
        requiresConfirmation: true,
        message: 'Confirm needed',
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
    });

    act(() => {
      useAppStore.setState({
        selectedTier: 'quality',
        tierEstimates: [
          mockTiers[0],
          { ...mockTiers[1], available: false },
        ] as any,
      });
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm and Proceed/i }),
    );
    expect(
      screen.getByText(
        "The 'quality' tier is currently unavailable in this deployment. Please select another tier.",
      ),
    ).toBeInTheDocument();

    act(() => {
      useAppStore.setState({
        selectedTier: 'fast',
        tierEstimates: mockTiers as any,
      });
    });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({
        requiresConfirmation: true,
        message: 'Confirm needed again',
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
    });

    act(() => {
      useAppStore.setState({ selectedTier: '' as any });
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm and Proceed/i }),
    );
    expect(
      screen.getByText('Please select a categorization tier'),
    ).toBeInTheDocument();

    // 3. Test 402 with requiresConfirmation: false -> goes to Analysis Error, not Cost Confirmation Required
    act(() => {
      useAppStore.setState({
        selectedTier: 'fast',
        tierEstimates: mockTiers as any,
      });
    });
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 402,
      json: async () => ({
        requiresConfirmation: false,
        message: '402 without confirmation flag',
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText('Analysis Error')).toBeInTheDocument();
      expect(
        screen.getByText('402 without confirmation flag'),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Cost Confirmation Required'),
      ).not.toBeInTheDocument();
    });
  });

  it('renders loading view with accurate progress percentage when analysisLoading is true', () => {
    useAppStore.setState({
      analysisLoading: true,
      selectedTier: 'quality',
      analysisProgress: { current: 25, total: 50 },
    });

    const { unmount } = render(<AnalyzeClient />);

    expect(screen.getByText('Analyzing Playlist')).toBeInTheDocument();
    expect(
      screen.getByText(/Categorizing videos using the High Quality tier/i),
    ).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('25 / 50')).toBeInTheDocument();
    unmount();

    useAppStore.setState({
      analysisLoading: true,
      selectedTier: 'fast',
      analysisProgress: { current: 0, total: 0 },
    });
    render(<AnalyzeClient />);
    expect(
      screen.getByText(/Categorizing videos using the Fast tier/i),
    ).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('handles LLM_UNAVAILABLE, generic API error, cached analysis restore/refresh, and Re-Analyze Anyway in double-charge dialog', async () => {
    useAppStore.getState().setCachedAnalysis('p1', {
      playlistId: 'p1',
      contentHash: 'hash-123',
      categories: [
        {
          id: 'c-cached',
          name: 'Cached Cat',
          videoIds: ['v1'],
          confidence: 0.95,
        },
      ],
      cachedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    });

    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValue({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
      tier: 'quality',
      model: 'claude-sonnet-5-5',
    });

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: 'LLM_UNAVAILABLE' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: 'OTHER', message: 'Custom server error' }),
      });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
      expect(screen.getByText('Cached Analysis Available')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Restore Cached Analysis/i }),
    );
    expect(useAppStore.getState().categories).toEqual([
      {
        id: 'c-cached',
        name: 'Cached Cat',
        videoIds: ['v1'],
        confidence: 0.95,
      },
    ]);
    expect(mockPush).toHaveBeenCalledWith('/review');

    fireEvent.click(
      screen.getByRole('button', { name: /Run Fresh Analysis/i }),
    );
    expect(
      screen.queryByText('Cached Analysis Available'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(mockPush).toHaveBeenCalledWith('/videos');

    fireEvent.click(screen.getByText('High Quality'));
    expect(useAppStore.getState().selectedTier).toBe('quality');
    expect(
      screen.getByText(
        /I authorize an estimated \$0\.0035 for the High Quality tier/i,
      ),
    ).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    expect(
      screen.getByText('Prevent Duplicate LLM Charges'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/analyzed using the High Quality tier/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /incur estimated charges of \$0\.0035 for the High Quality tier/i,
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(
      screen.queryByText('Prevent Duplicate LLM Charges'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    fireEvent.click(screen.getByRole('button', { name: /Re-Analyze Anyway/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'The AI categorization service is temporarily unavailable. Please try again or switch to another tier.',
        ),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Fast'));
    expect(
      screen.queryByText(
        'The AI categorization service is temporarily unavailable. Please try again or switch to another tier.',
      ),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText('Custom server error')).toBeInTheDocument();
    });

    const updatedCheckbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(updatedCheckbox);
    expect(screen.getByText('Custom server error')).toBeInTheDocument();
    fireEvent.click(updatedCheckbox);
    expect(screen.queryByText('Custom server error')).not.toBeInTheDocument();
  });

  it('disables Start Analysis and cost checkbox when selected tier is unavailable or missing from tierEstimates', () => {
    useAppStore.setState({
      selectedTier: 'quality',
      tierEstimates: [
        mockTiers[0],
        { ...mockTiers[1], available: false },
      ] as any,
    });

    const { unmount } = render(<AnalyzeClient />);

    expect(
      screen.getByRole('checkbox', { name: /I authorize an estimated/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Start Analysis/i }),
    ).toBeDisabled();
    unmount();

    useAppStore.setState({
      selectedTier: 'quality',
      tierEstimates: [mockTiers[0]] as any,
    });
    render(<AnalyzeClient />);
    expect(
      screen.getByRole('checkbox', { name: /I authorize an estimated/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Start Analysis/i }),
    ).toBeDisabled();
  });

  it('skips cache/session checks when currentSnapshot is null, and updates cache/session when currentSnapshot changes', async () => {
    useAppStore.setState({ currentSnapshot: null });
    useAppStore.getState().setCachedAnalysis('p1', {
      playlistId: 'p1',
      contentHash: 'hash-123',
      categories: [
        { id: 'c1', name: 'Cached Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      cachedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    });

    render(<AnalyzeClient />);

    expect(previewSessionModule.getPreviewSession).not.toHaveBeenCalled();
    expect(
      screen.queryByText('Cached Analysis Available'),
    ).not.toBeInTheDocument();

    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValueOnce({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [
        { id: 'c1', name: 'Existing Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
    });

    act(() => {
      useAppStore.setState({ currentSnapshot: mockSnapshot });
    });

    await waitFor(() => {
      expect(previewSessionModule.getPreviewSession).toHaveBeenCalledWith('p1');
      expect(screen.getByText('Cached Analysis Available')).toBeInTheDocument();
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });

    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValueOnce(
      null as any,
    );
    act(() => {
      useAppStore.setState({
        currentSnapshot: { ...mockSnapshot, contentHash: 'hash-new-no-cache' },
      });
    });

    await waitFor(() => {
      expect(
        screen.queryByText('Saved Sorting Preview Found'),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText('Cached Analysis Available')).toBeInTheDocument();
  });

  it('handles preview session mismatches, fetchEstimates error, savePreviewSession error, and fallback error messages', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    useAppStore.setState({
      tierEstimates: [] as any,
      playlists: [],
      tokenEstimate: {
        totalTokens: 123,
        estimatedCostUsd: 0.0005,
        videosCount: 1,
        avgTokensPerVideo: 123,
      },
    });
    vi.mocked(previewSessionModule.getPreviewSession).mockRejectedValueOnce(
      new Error('IDB read error'),
    );
    global.fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('Estimate network error'));

    const { unmount } = render(<AnalyzeClient />);

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to fetch tier estimates in AnalyzeClient:',
        expect.any(Error),
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to check existing preview session:',
        expect.any(Error),
      );
    });
    unmount();

    useAppStore.setState({ tierEstimates: mockTiers as any });
    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValueOnce({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'different-hash',
      videos: mockVideos,
      categories: [],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
    });

    const { unmount: unmount2 } = render(<AnalyzeClient />);
    await waitFor(() => {
      expect(previewSessionModule.getPreviewSession).toHaveBeenCalledWith('p1');
    });
    expect(
      screen.queryByText('Saved Sorting Preview Found'),
    ).not.toBeInTheDocument();
    unmount2();

    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValueOnce({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'completed' as any,
    });

    const { unmount: unmount3 } = render(<AnalyzeClient />);
    await waitFor(() => {
      expect(previewSessionModule.getPreviewSession).toHaveBeenCalledTimes(3);
    });
    expect(
      screen.queryByText('Saved Sorting Preview Found'),
    ).not.toBeInTheDocument();
    unmount3();

    vi.mocked(previewSessionModule.getPreviewSession).mockResolvedValueOnce({
      playlistId: 'p1',
      playlistTitle: 'Playlist 1',
      contentHash: 'hash-123',
      videos: mockVideos,
      categories: [
        { id: 'c1', name: 'Cat', videoIds: ['v1'], confidence: 0.9 },
      ],
      videosCount: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      status: 'pending_review',
    });
    vi.mocked(previewSessionModule.savePreviewSession).mockRejectedValueOnce(
      new Error('Save session error'),
    );

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 402,
        json: async () => ({ requiresConfirmation: true, message: '' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: 'UNKNOWN' }),
      })
      .mockRejectedValueOnce(new Error('Network crash'))
      .mockRejectedValueOnce('string throw')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          categories: [
            { id: 'c1', name: 'Gaming', videoIds: ['v1'], confidence: 0.9 },
          ],
          tier: 'fast',
          model: 'gemini-3.8-flash',
        }),
      });

    useAppStore.setState({
      tierEstimates: [{ ...mockTiers[0], estimate: undefined as any }] as any,
    });

    render(<AnalyzeClient />);

    await waitFor(() => {
      expect(
        screen.getByText('Saved Sorting Preview Found'),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/using the unknown tier/i)).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', {
      name: /I authorize an estimated/i,
    });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));

    expect(
      screen.getByText('Prevent Duplicate LLM Charges'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/analyzed using the unknown tier/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Re-Analyze Anyway/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Cost Confirmation Required'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Cost confirmation required'),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Confirm and Proceed/i }),
    );
    await waitFor(() => {
      expect(screen.getByText('Analysis failed')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText('Network crash')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText('Analysis failed')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    await waitFor(() => {
      expect(previewSessionModule.savePreviewSession).toHaveBeenCalledWith(
        expect.objectContaining({
          playlistTitle: 'Playlist',
          tokenEstimate: {
            totalTokens: 123,
            estimatedCostUsd: 0.0005,
            videosCount: 1,
            avgTokensPerVideo: 123,
          },
        }),
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to persist preview session:',
        expect.any(Error),
      );
    });

    consoleErrorSpy.mockRestore();
  });
});
