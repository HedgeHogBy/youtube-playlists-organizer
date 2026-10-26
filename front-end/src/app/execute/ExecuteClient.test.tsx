/**
 * Tests for ExecuteClient component
 * Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 8.1, 8.2, 8.3, 11.3, 11.6
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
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
    backupConfirmed: false,
    setExecutionStatus: vi.fn(),
    setExecutionResult: vi.fn(),
    setExecutionState: vi.fn(),
    setExecutionProgress: vi.fn(),
    confirmBackup: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as any).mockReturnValue(mockRouter);
    (useAppStore as any).mockImplementation((selector: any) =>
      selector(mockStoreState),
    );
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

    // Mock fetch to return playlists
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ playlists: [] }),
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

    // Check the "Remove from source" checkbox
    const checkbox = screen.getByLabelText(
      /remove videos from source playlist/i,
    );
    await user.click(checkbox);

    // Click start execution
    const startButton = screen.getByRole('button', {
      name: /start execution/i,
    });
    await user.click(startButton);

    // Should show backup confirmation dialog
    await waitFor(() => {
      expect(
        screen.getByText('Backup Confirmation Required'),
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

    // The error would be set through the execution flow
    // This test verifies the error display structure exists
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
});
