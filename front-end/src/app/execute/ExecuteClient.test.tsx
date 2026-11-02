/**
 * Tests for ExecuteClient component
 * Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 8.1, 8.2, 8.3, 11.3, 11.6
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import { ExecuteClient } from './ExecuteClient';
import { useAppStore } from '@/store/useAppStore';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}));

// Mock the store
vi.mock('@/store/useAppStore', () => ({
  useAppStore: vi.fn(),
}));

// Mock fetch
global.fetch = vi.fn();

describe('ExecuteClient', () => {
  const mockRouter = {
    push: vi.fn(),
  };

  const mockStoreState = {
    categories: [
      {
        id: 'cat1',
        name: 'Tech Tutorials',
        videoIds: ['vid1', 'vid2'],
        confidence: 0.9,
      },
      {
        id: 'cat2',
        name: 'Music Videos',
        videoIds: ['vid3'],
        confidence: 0.85,
      },
    ],
    videos: [
      {
        id: 'vid1',
        playlistItemId: 'item1',
        title: 'Video 1',
        description: 'Description 1',
        tags: [],
        categoryId: '1',
        thumbnailUrl: 'https://example.com/thumb1.jpg',
        duration: 'PT10M',
        channelName: 'Channel 1',
        channelCategory: 'Tech',
        publishedAt: '2024-01-01',
      },
    ],
    executionStatus: 'idle',
    executionResult: null,
    executionState: null,
    executionProgress: { current: 0, total: 0, currentOperation: '' },
    currentSnapshot: null,
    selectedPlaylistId: null,
    backupConfirmed: false,
    setExecutionStatus: vi.fn(),
    setExecutionResult: vi.fn(),
    setExecutionState: vi.fn(),
    setExecutionProgress: vi.fn(),
    confirmBackup: vi.fn(),
    clearActivePreviewSession: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    (useRouter as any).mockReturnValue(mockRouter);
    (useAppStore as any).mockImplementation((selector: any) =>
      selector(mockStoreState),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the execute page with start button', () => {
    render(<ExecuteClient />);

    expect(screen.getByText('Execute Categorization')).toBeInTheDocument();
    expect(screen.getByText('Ready to Execute')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /start execution/i }),
    ).toBeInTheDocument();
  });

  it('displays category and video count', () => {
    render(<ExecuteClient />);

    expect(
      screen.getByText(/2 playlists will be created/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/3 total videos/i)).toBeInTheDocument();
  });

  it('shows resume option when execution state exists', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionState: {
          executionId: 'exec1',
          status: 'paused',
          completedOperations: [],
          pendingOperations: [],
          lastSuccessfulIndex: 0,
        },
      }),
    );

    render(<ExecuteClient />);

    expect(screen.getByText('Resume Previous Execution')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /resume execution/i }),
    ).toBeInTheDocument();
  });

  it('displays success summary after completion', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'completed',
        executionResult: {
          createdPlaylists: [
            {
              categoryName: 'Tech Tutorials',
              playlistId: 'pl1',
              playlistUrl: 'https://www.youtube.com/playlist?list=pl1',
              videosAdded: 2,
            },
          ],
          failedOperations: [],
          removedFromSource: 0,
        },
      }),
    );

    render(<ExecuteClient />);

    expect(screen.getByText('Categorization Complete')).toBeInTheDocument();
    expect(screen.getByText('Tech Tutorials')).toBeInTheDocument();
    expect(screen.getByText('2 videos added')).toBeInTheDocument();
  });

  it('displays failed operations with retry option', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'completed',
        executionResult: {
          createdPlaylists: [],
          failedOperations: [
            {
              operation: 'Create playlist: Tech Tutorials',
              error: 'Rate limit exceeded',
              retryable: true,
            },
          ],
          removedFromSource: 0,
        },
      }),
    );

    render(<ExecuteClient />);

    expect(screen.getAllByText(/failed operations/i)[0]).toBeInTheDocument();
    expect(
      screen.getByText('Create playlist: Tech Tutorials'),
    ).toBeInTheDocument();
    expect(screen.getByText('Rate limit exceeded')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /retry failed operations/i }),
    ).toBeInTheDocument();
  });

  it('shows progress during execution', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'running',
        executionProgress: {
          current: 5,
          total: 10,
          currentOperation: 'Adding videos to Tech Tutorials',
        },
      }),
    );

    render(<ExecuteClient />);

    expect(screen.getByText('Executing Categorization')).toBeInTheDocument();
    expect(
      screen.getByText('Adding videos to Tech Tutorials'),
    ).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('5 of 10 operations')).toBeInTheDocument();
  });

  it('shows backup confirmation dialog when removing from source', async () => {
    const user = userEvent.setup();

    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({
        playlists: [],
        playlist: { id: 'pl-created' },
        successCount: 1,
        failureCount: 0,
        results: [],
      }),
    });

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        currentSnapshot: {
          playlistId: 'pl1',
          playlistTitle: 'Watch Later',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [],
          contentHash: 'hash123',
        },
      }),
    );

    render(<ExecuteClient />);

    const checkbox = screen.getByLabelText(
      /remove videos from source playlist/i,
    );
    await user.click(checkbox);

    const startButton = screen.getByRole('button', {
      name: /start execution/i,
    });
    await user.click(startButton);

    await waitFor(() => {
      expect(
        screen.getByText('Backup Confirmation Required'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /You are about to remove videos from the source playlist/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(/Snapshot available:/i)).toBeInTheDocument();
      expect(screen.getByText('Watch Later')).toBeInTheDocument();
    });

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    await user.click(cancelButton);

    await waitFor(() => {
      expect(
        screen.queryByText('Backup Confirmation Required'),
      ).not.toBeInTheDocument();
    });
    expect(mockStoreState.confirmBackup).not.toHaveBeenCalled();

    await user.click(startButton);
    await waitFor(() => {
      expect(
        screen.getByText('Backup Confirmation Required'),
      ).toBeInTheDocument();
    });

    const confirmButton = screen.getByRole('button', {
      name: /I Have a Backup, Continue/i,
    });
    await user.click(confirmButton);

    expect(mockStoreState.confirmBackup).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.queryByText('Backup Confirmation Required'),
      ).not.toBeInTheDocument();
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });
  });

  it('detects and displays playlist name conflicts before execution', async () => {
    const user = userEvent.setup();

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        playlists: [{ id: 'pl-conflict-1', title: 'tech tutorials' }],
      }),
    });

    render(<ExecuteClient />);

    const startButton = screen.getByRole('button', {
      name: /start execution/i,
    });
    await user.click(startButton);

    await waitFor(() => {
      expect(screen.getByText('Playlist Name Conflicts')).toBeInTheDocument();
      expect(screen.getByLabelText('Tech Tutorials')).toBeInTheDocument();
    });

    const cancelConflict = screen.getByRole('button', { name: /cancel/i });
    await user.click(cancelConflict);

    await waitFor(() => {
      expect(
        screen.queryByText('Playlist Name Conflicts'),
      ).not.toBeInTheDocument();
    });
  });

  it('displays error message when checking conflicts fails', async () => {
    const user = userEvent.setup();

    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    render(<ExecuteClient />);

    const startButton = screen.getByRole('button', {
      name: /start execution/i,
    });
    await user.click(startButton);

    await waitFor(() => {
      expect(
        screen.getByText('Failed to check for playlist name conflicts'),
      ).toBeInTheDocument();
    });
  });

  it('redirects to review page if no categories', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        categories: [],
      }),
    );

    render(<ExecuteClient />);

    expect(mockRouter.push).toHaveBeenCalledWith('/review');
  });

  it('displays error message when execution fails', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'error',
      }),
    );

    render(<ExecuteClient />);

    expect(screen.getByText('Execute Categorization')).toBeInTheDocument();
  });

  it('marks preview session in_execution on start and completes it on finish (G6, T4)', async () => {
    const user = userEvent.setup();
    const previewSessionModule = await import('@/lib/preview-session');
    const statusSpy = vi
      .spyOn(previewSessionModule, 'updatePreviewSessionStatus')
      .mockResolvedValue(null);
    const completeSpy = vi
      .spyOn(previewSessionModule, 'completePreviewSession')
      .mockResolvedValue(undefined);
    const clearActiveSpy = vi.fn();

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        selectedPlaylistId: 'pl-exec-1',
        clearActivePreviewSession: clearActiveSpy,
      }),
    );

    (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(
      (url: string) => {
        if (url === '/api/playlists') {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              playlists: [],
              playlist: { id: 'created-pl-1' },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({
            successCount: 2,
            failureCount: 0,
            results: [],
          }),
        });
      },
    );

    render(<ExecuteClient />);

    const startBtn = screen.getByRole('button', { name: /start execution/i });
    await user.click(startBtn);

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('pl-exec-1', 'in_execution');
      expect(completeSpy).toHaveBeenCalledWith('pl-exec-1');
      expect(clearActiveSpy).toHaveBeenCalled();
    });

    statusSpy.mockRestore();
    completeSpy.mockRestore();
  });

  it('calls /api/execution/resume when Resume Execution button is clicked and handles both success and failure', async () => {
    const user = userEvent.setup();
    const clearActivePreviewSession = vi.fn();

    const pausedState = {
      executionId: 'exec-resume-1',
      status: 'paused' as const,
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist' as const, categoryId: 'cat1' },
      ],
      lastSuccessfulIndex: -1,
    };

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionState: pausedState,
        selectedPlaylistId: 'pl-selected',
        clearActivePreviewSession,
      }),
    );

    const mockResult = {
      createdPlaylists: [
        {
          categoryName: 'Tech Tutorials',
          playlistId: 'pl-new',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-new',
          videosAdded: 2,
        },
      ],
      failedOperations: [],
      removedFromSource: 0,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        result: mockResult,
        state: { ...pausedState, status: 'completed', pendingOperations: [] },
      }),
    });

    const { unmount } = render(<ExecuteClient />);

    expect(screen.queryByText('Ready to Execute')).not.toBeInTheDocument();
    const resumeBtn = screen.getByRole('button', { name: /resume execution/i });
    await user.click(resumeBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/execution/resume',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            executionState: pausedState,
            categories: mockStoreState.categories,
          }),
        }),
      );
      expect(mockStoreState.setExecutionResult).toHaveBeenCalledWith(
        mockResult,
      );
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
      expect(clearActivePreviewSession).toHaveBeenCalledTimes(1);
    });

    unmount();

    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ message: 'Server resume failure' }),
    });

    render(<ExecuteClient />);
    await user.click(screen.getByRole('button', { name: /resume execution/i }));

    await waitFor(() => {
      expect(screen.getByText('Execution Error')).toBeInTheDocument();
      expect(screen.getByText('Server resume failure')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText('Server resume failure')).not.toBeInTheDocument();
  });

  it('executes full categorization flow with removeFromSource and handles partial failures', async () => {
    const user = userEvent.setup();

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        backupConfirmed: true,
        currentSnapshot: {
          playlistId: 'pl-src',
          playlistTitle: 'Watch Later',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [
            {
              videoId: 'vid1',
              playlistItemId: 'item1',
              title: 'V1',
              position: 0,
              metadata: {} as any,
            },
            {
              videoId: 'vid2',
              playlistItemId: 'item2',
              title: 'V2',
              position: 1,
              metadata: {} as any,
            },
          ],
          contentHash: 'hash123',
        },
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlist: { id: 'pl-created-1' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          successCount: 1,
          failureCount: 1,
          results: [
            { videoId: 'vid1', playlistItemId: 'new-item-1' },
            { videoId: 'vid2', error: { message: 'Quota error on vid2' } },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Playlist creation failed' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          successCount: 1,
          failureCount: 1,
          results: [
            { playlistItemId: 'item1', success: true },
            {
              playlistItemId: 'item2',
              error: { message: 'Remove failed for item2' },
            },
          ],
        }),
      });

    render(<ExecuteClient />);

    await user.click(
      screen.getByLabelText(/remove videos from source playlist/i),
    );
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });

    expect(mockStoreState.setExecutionResult).toHaveBeenCalledWith({
      createdPlaylists: [
        {
          categoryName: 'Tech Tutorials',
          playlistId: 'pl-created-1',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-created-1',
          videosAdded: 1,
        },
      ],
      failedOperations: [
        {
          operation: 'Add video vid2 to Tech Tutorials',
          error: 'Quota error on vid2',
          retryable: true,
        },
        {
          operation: 'Create/populate playlist: Music Videos',
          error: 'Playlist creation failed',
          retryable: true,
        },
        {
          operation: 'Remove video from source playlist',
          error: 'Remove failed for item2',
          retryable: true,
        },
      ],
      removedFromSource: 1,
    });
  });

  it('retries failed operations when Retry Failed Operations button is clicked and handles navigation buttons on completed view', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'completed',
        executionResult: {
          createdPlaylists: [
            {
              categoryName: 'Single Video Playlist',
              playlistId: 'pl1',
              playlistUrl: 'https://www.youtube.com/playlist?list=pl1',
              videosAdded: 1,
            },
          ],
          failedOperations: [
            {
              operation: 'Add video vid2 to Tech Tutorials',
              error: 'Rate limit exceeded',
              retryable: true,
            },
          ],
          removedFromSource: 1,
        },
      }),
    );

    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({
        playlist: { id: 'pl-retried' },
        successCount: 1,
        failureCount: 0,
        results: [],
      }),
    });

    render(<ExecuteClient />);

    expect(screen.getByText('1 video added')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/playlist?list=pl1',
      '_blank',
    );

    await user.click(
      screen.getByRole('button', { name: /retry failed operations/i }),
    );
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/playlists',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    await user.click(
      screen.getByRole('button', { name: /return to dashboard/i }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');

    await user.click(
      screen.getByRole('button', { name: /start new organization/i }),
    );
    expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith('idle');
    expect(mockStoreState.setExecutionResult).toHaveBeenCalledWith(null);
    expect(mockRouter.push).toHaveBeenCalledWith('/review');

    openSpy.mockRestore();
  });

  it('covers singular playlist count, Back to Review button, and does not redirect when categories is empty but executionStatus is not idle', async () => {
    const user = userEvent.setup();
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        categories: [
          {
            id: 'cat1',
            name: 'Solo Category',
            videoIds: ['vid1'],
            confidence: 0.9,
          },
        ],
      }),
    );

    const { unmount } = render(<ExecuteClient />);
    expect(
      screen.getByText('1 playlist will be created with 1 total videos.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /back to review/i }));
    expect(mockRouter.push).toHaveBeenCalledWith('/review');
    unmount();

    mockRouter.push.mockClear();
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        categories: [],
        executionStatus: 'running',
      }),
    );
    render(<ExecuteClient />);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('shows resume option when executionState status is in_progress, not when completed, and hides resume card when executionStatus !== idle', () => {
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionState: {
          executionId: 'exec-ip',
          status: 'in_progress',
          completedOperations: [],
          pendingOperations: [],
          lastSuccessfulIndex: 0,
        },
      }),
    );
    const { unmount } = render(<ExecuteClient />);
    expect(screen.getByText('Resume Previous Execution')).toBeInTheDocument();
    unmount();

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionState: {
          executionId: 'exec-comp',
          status: 'completed',
          completedOperations: [],
          pendingOperations: [],
          lastSuccessfulIndex: 0,
        },
      }),
    );
    const { unmount: unmount2 } = render(<ExecuteClient />);
    expect(
      screen.queryByText('Resume Previous Execution'),
    ).not.toBeInTheDocument();
    unmount2();

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionStatus: 'running',
        executionState: {
          executionId: 'exec-ip',
          status: 'in_progress',
          completedOperations: [],
          pendingOperations: [],
          lastSuccessfulIndex: 0,
        },
      }),
    );
    render(<ExecuteClient />);
    expect(
      screen.queryByText('Resume Previous Execution'),
    ).not.toBeInTheDocument();
  });

  it('calculates ETA during execution for progress <= 0.1, > 0.1 (< 60s and >= 60s)', async () => {
    const user = userEvent.setup();
    let currentMockState = {
      ...mockStoreState,
      executionStatus: 'idle' as any,
      executionProgress: {
        current: 1,
        total: 10,
        currentOperation: 'Starting...',
      },
    };
    (useAppStore as any).mockImplementation((selector: any) =>
      selector(currentMockState),
    );

    let resolveSecondFetch!: (val: any) => void;
    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: [] }),
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecondFetch = resolve;
          }),
      );

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(10000);

    const { rerender } = render(<ExecuteClient />);

    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(screen.getByText('Executing Categorization')).toBeInTheDocument();
    });

    nowSpy.mockReturnValue(15000);
    rerender(<ExecuteClient />);
    expect(screen.queryByText(/Est\./)).not.toBeInTheDocument();

    currentMockState = {
      ...currentMockState,
      executionProgress: { current: 2, total: 10, currentOperation: 'Step 2' },
    };
    rerender(<ExecuteClient />);
    await waitFor(() => {
      expect(screen.getByText('Est. 20s remaining')).toBeInTheDocument();
    });

    nowSpy.mockReturnValue(25000);
    currentMockState = {
      ...currentMockState,
      executionProgress: { current: 2, total: 10, currentOperation: 'Step 2b' },
    };
    rerender(<ExecuteClient />);
    await waitFor(() => {
      expect(screen.getByText('Est. 1m 0s remaining')).toBeInTheDocument();
    });

    nowSpy.mockReturnValue(30000);
    currentMockState = {
      ...currentMockState,
      executionProgress: { current: 2, total: 10, currentOperation: 'Step 2c' },
    };
    rerender(<ExecuteClient />);
    await waitFor(() => {
      expect(screen.getByText('Est. 1m 20s remaining')).toBeInTheDocument();
    });

    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({
        playlist: { id: 'pl-2' },
        successCount: 1,
        failureCount: 0,
        results: [],
      }),
    });
    resolveSecondFetch({
      ok: true,
      json: async () => ({
        playlist: { id: 'pl-1' },
        successCount: 1,
        failureCount: 0,
        results: [],
      }),
    });
    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });
    nowSpy.mockRestore();
  });

  it('handles conflict resolution renaming, continuing to backup dialog or directly to execution, and verifies API request payloads', async () => {
    const user = userEvent.setup();
    const previewSessionModule = await import('@/lib/preview-session');
    const statusPreviewSpy = vi
      .spyOn(previewSessionModule, 'updatePreviewSessionStatus')
      .mockRejectedValueOnce(new Error('Status update error'));
    const completePreviewSpy = vi
      .spyOn(previewSessionModule, 'completePreviewSession')
      .mockRejectedValueOnce(new Error('IDB error'));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        selectedPlaylistId: 'pl-selected-only',
        currentSnapshot: null,
        categories: [
          {
            id: 'cat1',
            name: 'Tech Tutorials',
            videoIds: ['vid1'],
            confidence: 0.9,
          },
          {
            id: 'cat2',
            name: 'Existing Matched',
            videoIds: ['vid2'],
            confidence: 0.85,
            matchingPlaylistId: 'pl-already-matched',
          },
          {
            id: 'cat3',
            name: 'Empty Cat',
            videoIds: [],
            confidence: 0.8,
          },
        ],
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          playlists: [
            { id: 'pl-existing-1', title: 'tech tutorials' },
            { id: 'pl-already-matched', title: 'Existing Matched' },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlist: { id: 'pl-new-1' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          successCount: 1,
          failureCount: 0,
          results: [{ videoId: 'vid1', playlistItemId: 'item1' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          successCount: 1,
          failureCount: 0,
          results: [{ videoId: 'vid2', playlistItemId: 'item2' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlist: { id: 'pl-new-3' } }),
      });

    render(<ExecuteClient />);

    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(screen.getByText('Playlist Name Conflicts')).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Tech Tutorials')).toBeInTheDocument();
    expect(screen.queryByLabelText('Existing Matched')).not.toBeInTheDocument();

    const input = screen.getByLabelText('Tech Tutorials');
    await user.clear(input);
    await user.type(input, 'Renamed Tech');

    await user.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });

    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      0,
      5,
      'Starting execution...',
    );
    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      0,
      5,
      'Creating playlist: Renamed Tech',
    );
    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      1,
      5,
      'Adding 1 videos to Renamed Tech',
    );
    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      3,
      5,
      'Adding 1 videos to Existing Matched',
    );
    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      4,
      5,
      'Creating playlist: Empty Cat',
    );
    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      5,
      5,
      'Execution complete',
    );

    expect(global.fetch).toHaveBeenCalledWith('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Renamed Tech',
        description:
          'Auto-organized playlist created by YouTube Playlist Organizer',
        privacyStatus: 'private',
      }),
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/playlists/pl-new-1/videos',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoIds: ['vid1'] }),
      },
    );

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/playlists/pl-already-matched/videos',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoIds: ['vid2'] }),
      },
    );

    expect(statusPreviewSpy).toHaveBeenCalledWith(
      'pl-selected-only',
      'in_execution',
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to mark preview session in_execution:',
      expect.any(Error),
    );
    expect(completePreviewSpy).toHaveBeenCalledWith('pl-selected-only');
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to complete preview session:',
      expect.any(Error),
    );

    statusPreviewSpy.mockRestore();
    completePreviewSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('opens backup dialog after conflict resolution when removeFromSource is checked and backupConfirmed is false, and supports downloading backup', async () => {
    const user = userEvent.setup();
    const createObjectURLSpy = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURLSpy = vi.fn();
    global.URL.createObjectURL = createObjectURLSpy;
    global.URL.revokeObjectURL = revokeObjectURLSpy;
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        backupConfirmed: false,
        currentSnapshot: {
          playlistId: 'pl1',
          playlistTitle: 'Watch Later',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [],
          contentHash: 'hash123',
        },
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          playlists: [{ id: 'pl-existing-1', title: 'tech tutorials' }],
        }),
      })
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          playlist: { id: 'pl-new' },
          successCount: 1,
          failureCount: 0,
          results: [],
        }),
      });

    render(<ExecuteClient />);

    await user.click(
      screen.getByLabelText(/remove videos from source playlist/i),
    );
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(screen.getByText('Playlist Name Conflicts')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Backup Confirmation Required'),
      ).toBeInTheDocument();
    });

    const downloadBtn = screen.getByRole('button', {
      name: /download backup/i,
    });
    await user.click(downloadBtn);

    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
    expect(blobArg.type).toBe('application/json');
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');

    await user.click(
      screen.getByRole('button', { name: /i have a backup, continue/i }),
    );

    await waitFor(() => {
      expect(mockStoreState.confirmBackup).toHaveBeenCalled();
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });

    anchorClickSpy.mockRestore();
  });

  it('handles fallback error messages in createPlaylist, addVideos, and batch-remove when API returns non-ok or non-Error throws', async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        backupConfirmed: true,
        currentSnapshot: {
          playlistId: 'pl-src',
          playlistTitle: 'Watch Later',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [
            {
              videoId: 'vid1',
              playlistItemId: 'item1',
              title: 'V1',
              position: 0,
              metadata: {} as any,
            },
          ],
          contentHash: 'hash123',
        },
        categories: [
          { id: 'c1', name: 'Cat1', videoIds: ['vid1'], confidence: 0.9 },
          {
            id: 'c2',
            name: 'Cat2',
            videoIds: ['vid2'],
            confidence: 0.9,
            matchingPlaylistId: 'pl-2',
          },
          {
            id: 'c3',
            name: 'Cat3',
            videoIds: ['vid3'],
            confidence: 0.9,
            matchingPlaylistId: 'pl-3',
          },
          { id: 'c4', name: 'Cat4', videoIds: ['vid4'], confidence: 0.9 },
        ],
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: [] }),
      })
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Custom add error' }),
      })
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) })
      .mockRejectedValueOnce('string-rejection')
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) });

    render(<ExecuteClient />);

    await user.click(
      screen.getByLabelText(/remove videos from source playlist/i),
    );
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });

    expect(mockStoreState.setExecutionProgress).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      'Removing videos from source playlist...',
    );

    expect(global.fetch).toHaveBeenCalledWith('/api/playlists/batch-remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistItemIds: ['item1'] }),
    });

    expect(mockStoreState.setExecutionResult).toHaveBeenCalledWith({
      createdPlaylists: [],
      failedOperations: [
        {
          operation: 'Create/populate playlist: Cat1',
          error: 'Failed to create playlist',
          retryable: true,
        },
        {
          operation: 'Create/populate playlist: Cat2',
          error: 'Custom add error',
          retryable: true,
        },
        {
          operation: 'Create/populate playlist: Cat3',
          error: 'Failed to add videos',
          retryable: true,
        },
        {
          operation: 'Create/populate playlist: Cat4',
          error: 'Unknown error',
          retryable: true,
        },
        {
          operation: 'Remove videos from source playlist',
          error: 'Failed to remove videos from source',
          retryable: true,
        },
      ],
      removedFromSource: 0,
    });

    consoleErrorSpy.mockRestore();
  });

  it('handles non-Error throw in batch-remove and outer catch block in executeCategorization', async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        backupConfirmed: true,
        currentSnapshot: {
          playlistId: 'pl-src',
          playlistTitle: 'Watch Later',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [
            {
              videoId: 'vid1',
              playlistItemId: 'item1',
              title: 'V1',
              position: 0,
              metadata: {} as any,
            },
          ],
          contentHash: 'hash123',
        },
        categories: [
          {
            id: 'c1',
            name: 'Cat1',
            videoIds: [],
            confidence: 0.9,
            matchingPlaylistId: 'pl-1',
          },
        ],
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: [] }),
      })
      .mockRejectedValueOnce('batch-remove-non-error');

    const { unmount } = render(<ExecuteClient />);
    await user.click(
      screen.getByLabelText(/remove videos from source playlist/i),
    );
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(mockStoreState.setExecutionResult).toHaveBeenCalledWith(
        expect.objectContaining({
          failedOperations: [
            {
              operation: 'Remove videos from source playlist',
              error: 'Unknown error',
              retryable: true,
            },
          ],
        }),
      );
    });
    unmount();

    const throwingProgress = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('Fatal outer error');
      })
      .mockImplementationOnce(() => {
        throw 'Fatal non-error';
      });

    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        setExecutionProgress: throwingProgress,
      }),
    );

    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({ playlists: [] }),
    });

    render(<ExecuteClient />);
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(screen.getByText('Fatal outer error')).toBeInTheDocument();
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith('error');
    });

    await user.click(screen.getByRole('button', { name: /start execution/i }));
    await waitFor(() => {
      expect(
        screen.getByText('An unexpected error occurred during execution'),
      ).toBeInTheDocument();
    });

    consoleErrorSpy.mockRestore();
  });

  it('displays Source Removal Summary when removeFromSource is true and removedFromSource > 0 (singular and plural)', async () => {
    const user = userEvent.setup();
    let currentMockState: any = {
      ...mockStoreState,
      backupConfirmed: true,
      currentSnapshot: {
        playlistId: 'pl-src',
        playlistTitle: 'Watch Later',
        createdAt: '2024-01-01T00:00:00Z',
        videos: [
          {
            videoId: 'vid1',
            playlistItemId: 'item1',
            title: 'V1',
            position: 0,
            metadata: {} as any,
          },
        ],
        contentHash: 'hash123',
      },
      categories: [
        {
          id: 'c1',
          name: 'Cat1',
          videoIds: [],
          confidence: 0.9,
          matchingPlaylistId: 'pl-1',
        },
      ],
    };

    (useAppStore as any).mockImplementation((selector: any) =>
      selector(currentMockState),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ playlists: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ successCount: 1, failureCount: 0, results: [] }),
      });

    const { rerender } = render(<ExecuteClient />);

    await user.click(
      screen.getByLabelText(/remove videos from source playlist/i),
    );
    await user.click(screen.getByRole('button', { name: /start execution/i }));

    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith(
        'completed',
      );
    });

    currentMockState = {
      ...currentMockState,
      executionStatus: 'completed',
      executionResult: {
        createdPlaylists: [],
        failedOperations: [
          {
            operation: 'Non-retryable op',
            error: 'Fatal error',
            retryable: false,
          },
        ],
        removedFromSource: 1,
      },
    };
    rerender(<ExecuteClient />);

    expect(screen.getByText(/Removed from source:/)).toBeInTheDocument();
    expect(screen.getByText(/1 video$/)).toBeInTheDocument();
    expect(screen.queryByText('Retryable')).not.toBeInTheDocument();

    (global.fetch as any).mockClear();
    await user.click(
      screen.getByRole('button', { name: /retry failed operations/i }),
    );
    expect(global.fetch).not.toHaveBeenCalled();

    currentMockState = {
      ...currentMockState,
      executionResult: {
        createdPlaylists: [],
        failedOperations: [],
        removedFromSource: 2,
      },
    };
    rerender(<ExecuteClient />);
    expect(screen.getByText(/2 videos$/)).toBeInTheDocument();

    currentMockState = {
      ...currentMockState,
      executionResult: {
        createdPlaylists: [],
        failedOperations: [],
        removedFromSource: 0,
      },
    };
    rerender(<ExecuteClient />);
    expect(screen.queryByText(/Removed from source:/)).not.toBeInTheDocument();
  });

  it('handles resumeExecution when data.success is false, default error messages, and previewSession errors', async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const previewSessionModule = await import('@/lib/preview-session');
    const statusPreviewSpy = vi
      .spyOn(previewSessionModule, 'updatePreviewSessionStatus')
      .mockRejectedValueOnce(new Error('Preview status error'));
    const completePreviewSpy = vi
      .spyOn(previewSessionModule, 'completePreviewSession')
      .mockRejectedValueOnce(new Error('Preview complete error'));

    const pausedState = {
      executionId: 'exec-resume-2',
      status: 'paused' as const,
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    const clearActivePreviewSession = vi.fn();
    (useAppStore as any).mockImplementation((selector: any) =>
      selector({
        ...mockStoreState,
        executionState: pausedState,
        currentSnapshot: {
          playlistId: 'pl-snap',
          playlistTitle: 'Snap',
          createdAt: '2024-01-01T00:00:00Z',
          videos: [],
          contentHash: 'h',
        },
        clearActivePreviewSession,
      }),
    );

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: {
            createdPlaylists: [],
            failedOperations: [],
            removedFromSource: 0,
          },
          state: pausedState,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: false,
          result: {
            createdPlaylists: [],
            failedOperations: [],
            removedFromSource: 0,
          },
          state: pausedState,
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({}),
      })
      .mockRejectedValueOnce('non-error-resume');

    render(<ExecuteClient />);

    await user.click(screen.getByRole('button', { name: /resume execution/i }));
    await waitFor(() => {
      expect(statusPreviewSpy).toHaveBeenCalledWith('pl-snap', 'in_execution');
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to mark preview session in_execution:',
        expect.any(Error),
      );
      expect(completePreviewSpy).toHaveBeenCalledWith('pl-snap');
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to complete preview session:',
        expect.any(Error),
      );
    });

    clearActivePreviewSession.mockClear();
    await user.click(screen.getByRole('button', { name: /resume execution/i }));
    await waitFor(() => {
      expect(mockStoreState.setExecutionStatus).toHaveBeenCalledWith('error');
      expect(clearActivePreviewSession).not.toHaveBeenCalled();
    });

    await user.click(screen.getByRole('button', { name: /resume execution/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Failed to resume execution'),
      ).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /dismiss/i }));

    await user.click(screen.getByRole('button', { name: /resume execution/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Failed to resume execution'),
      ).toBeInTheDocument();
    });

    statusPreviewSpy.mockRestore();
    completePreviewSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });
});
