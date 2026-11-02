/**
 * Tests for RestoreClient component
 * Requirements: 11.7, 11.8
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RestoreClient } from './RestoreClient';
import type { PlaylistSnapshot } from '@/lib/types';

// Mock next/navigation
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock components
vi.mock('@/components/backup/SnapshotImport', () => ({
  SnapshotImport: ({ onImport, onValidationError }: any) => (
    <div data-testid="snapshot-import">
      <button
        onClick={() => {
          const mockSnapshot: PlaylistSnapshot = {
            playlistId: 'test-playlist',
            playlistTitle: 'Test Playlist',
            createdAt: new Date().toISOString(),
            videos: [
              {
                videoId: 'video1',
                playlistItemId: 'item1',
                title: 'Video 1',
                position: 0,
                metadata: {
                  videoId: 'video1',
                  title: 'Video 1',
                  description: 'Test video',
                  tags: ['tag1'],
                  channelName: 'Test Channel',
                  channelCategory: 'Test',
                },
              },
            ],
            contentHash: 'a'.repeat(64),
          };
          onImport(mockSnapshot);
        }}
      >
        Import Valid Snapshot
      </button>
      <button
        onClick={() => {
          onValidationError(['Invalid JSON format']);
        }}
      >
        Import Invalid Snapshot
      </button>
      <button
        onClick={() =>
          onValidationError(
            Array.from({ length: 5 }, (_, i) => `error-${i + 1}`),
          )
        }
      >
        Import 5 Errors
      </button>
      <button
        onClick={() =>
          onValidationError(
            Array.from({ length: 7 }, (_, i) => `error-${i + 1}`),
          )
        }
      >
        Import 7 Errors
      </button>
    </div>
  ),
}));

vi.mock('@/components/backup/RestorePreview', () => ({
  RestorePreview: ({ snapshot, onConfirm, onCancel, isRestoring }: any) => (
    <div data-testid="restore-preview">
      <div>Snapshot: {snapshot?.playlistTitle}</div>
      <div>Videos: {snapshot?.videos.length}</div>
      <button onClick={() => onConfirm(snapshot)} disabled={isRestoring}>
        Confirm Restore
      </button>
      <button onClick={onCancel} disabled={isRestoring}>
        Cancel
      </button>
    </div>
  ),
}));

describe('RestoreClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  it('renders import section initially and navigates to dashboard when header Dashboard button is clicked', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    expect(screen.getByText('Restore Playlist')).toBeInTheDocument();
    expect(
      screen.getByText('Import a backup file to restore your playlist'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /dashboard/i }));
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('displays preview after valid snapshot import and sets default customTitle with (Restored) suffix', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
      expect(screen.getByText('Snapshot: Test Playlist')).toBeInTheDocument();
      expect(screen.getByText('Videos: 1')).toBeInTheDocument();
      expect(screen.getByLabelText('Playlist Title')).toHaveValue(
        'Test Playlist (Restored)',
      );
    });
  });

  it('displays validation errors for invalid snapshot and clears previous snapshot', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    const importButton = screen.getByText('Import Invalid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByText('Invalid Backup File')).toBeInTheDocument();
      expect(screen.getByText(/Invalid JSON format/)).toBeInTheDocument();
    });
    expect(
      screen.getByText('The uploaded file is not a valid playlist backup:'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/more errors/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('restore-preview')).not.toBeInTheDocument();
  });

  it('lists at most five validation errors and summarizes the remainder', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    await user.click(screen.getByText('Import 7 Errors'));

    await waitFor(() => {
      expect(screen.getByText('Invalid Backup File')).toBeInTheDocument();
    });
    for (const n of [1, 2, 3, 4, 5]) {
      expect(screen.getByText(`error-${n}`)).toBeInTheDocument();
    }
    expect(screen.queryByText('error-6')).not.toBeInTheDocument();
    expect(screen.queryByText('error-7')).not.toBeInTheDocument();
    expect(screen.getByText('...and 2 more errors')).toBeInTheDocument();
  });

  it('does not show an overflow summary for exactly five validation errors', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    await user.click(screen.getByText('Import 5 Errors'));

    await waitFor(() => {
      expect(screen.getByText('error-5')).toBeInTheDocument();
    });
    expect(screen.queryByText(/more errors/)).not.toBeInTheDocument();
  });

  it('clears validation errors after a subsequent valid import', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    await user.click(screen.getByText('Import Invalid Snapshot'));
    await waitFor(() => {
      expect(screen.getByText('Invalid Backup File')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Import Valid Snapshot'));

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    expect(screen.queryByText('Invalid Backup File')).not.toBeInTheDocument();
  });

  it('allows customizing playlist title', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    const titleInput = screen.getByLabelText('Playlist Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'My Custom Title');

    expect(titleInput).toHaveValue('My Custom Title');
  });

  it('executes restoration successfully, opens external playlist link, and returns to dashboard', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    const mockResponse = {
      success: true,
      playlistId: 'new-playlist-id',
      playlistUrl: 'https://www.youtube.com/playlist?list=new-playlist-id',
      videosRestored: 1,
      failedVideos: [],
      preview: false,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);

    await waitFor(() => {
      expect(screen.getByText('Restoration Complete')).toBeInTheDocument();
      expect(screen.getByText('1 video restored')).toBeInTheDocument();
      expect(screen.getByText('Test Playlist (Restored)')).toBeInTheDocument();
      expect(screen.queryByText(/Failed Videos/)).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /open playlist/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/playlist?list=new-playlist-id',
      '_blank',
    );

    await user.click(
      screen.getByRole('button', { name: /return to dashboard/i }),
    );
    expect(mockPush).toHaveBeenCalledWith('/dashboard');

    openSpy.mockRestore();
  });

  it('displays plural videos restored, fallback snapshot title when customTitle is cleared, and failed videos', async () => {
    const user = userEvent.setup();

    const mockResponse = {
      success: false,
      playlistId: 'new-playlist-id',
      playlistUrl: 'https://www.youtube.com/playlist?list=new-playlist-id',
      videosRestored: 2,
      failedVideos: [
        {
          videoId: 'video1',
          title: 'Video 1',
          error: 'Video not found',
        },
      ],
      preview: false,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    const titleInput = screen.getByLabelText('Playlist Title');
    await user.clear(titleInput);
    expect(titleInput).toHaveValue('');

    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);

    await waitFor(() => {
      expect(screen.getByText('Restoration Complete')).toBeInTheDocument();
      expect(screen.getByText('2 videos restored')).toBeInTheDocument();
      expect(screen.getByText('Test Playlist')).toBeInTheDocument();
      expect(screen.getByText('Failed Videos (1)')).toBeInTheDocument();
      expect(screen.getByText('Video 1')).toBeInTheDocument();
      expect(screen.getByText('Video not found')).toBeInTheDocument();
    });
  });

  it('handles restoration errors, unexpected preview response, default error messages, dismiss button, and clears error on retry or cancel', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();

    (global.fetch as any)
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Network error' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ preview: true }),
      })
      .mockRejectedValueOnce('raw string error');

    render(<RestoreClient />);

    await user.click(screen.getByText('Import Valid Snapshot'));
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    // 1. Confirm restore -> 'Network error', then test Dismiss button
    await user.click(screen.getByText('Confirm Restore'));
    await waitFor(() => {
      expect(screen.getByText('Restoration Error')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText('Network error')).not.toBeInTheDocument();

    // 2. Confirm restore again -> 'Failed to restore playlist'
    await user.click(screen.getByText('Confirm Restore'));
    await waitFor(() => {
      expect(
        screen.getByText('Failed to restore playlist'),
      ).toBeInTheDocument();
    });

    // 3. Confirm restore again -> 'Unexpected preview response'
    await user.click(screen.getByText('Confirm Restore'));
    await waitFor(() => {
      expect(
        screen.getByText('Unexpected preview response'),
      ).toBeInTheDocument();
    });

    // 4. Confirm restore again -> 'An unexpected error occurred during restoration'
    await user.click(screen.getByText('Confirm Restore'));
    await waitFor(() => {
      expect(
        screen.getByText('An unexpected error occurred during restoration'),
      ).toBeInTheDocument();
    });

    // Clicking Cancel clears snapshot, customTitle, and error
    await user.click(screen.getByText('Cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('restore-preview')).not.toBeInTheDocument();
      expect(screen.queryByText('Restoration Error')).not.toBeInTheDocument();
      expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();
    });

    consoleSpy.mockRestore();
  });

  it('allows starting new restoration after completion and resets state', async () => {
    const user = userEvent.setup();
    const mockResponse = {
      success: true,
      playlistId: 'new-playlist-id',
      playlistUrl: 'https://www.youtube.com/playlist?list=new-playlist-id',
      videosRestored: 1,
      failedVideos: [],
      preview: false,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);

    await waitFor(() => {
      expect(screen.getByText('Restoration Complete')).toBeInTheDocument();
    });

    const startNewButton = screen.getByText('Restore Another Playlist');
    await user.click(startNewButton);

    await waitFor(() => {
      expect(
        screen.queryByText('Restoration Complete'),
      ).not.toBeInTheDocument();
      expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();
    });
  });

  it('sends correct API request with previewOnly: false and custom title', async () => {
    const user = userEvent.setup();
    let capturedBody: any = null;
    const mockFetch = vi
      .fn()
      .mockImplementationOnce(async (_url: string, init?: RequestInit) => {
        capturedBody = JSON.parse(init?.body as string);
        return {
          ok: true,
          json: async () => ({
            success: true,
            playlistId: 'new-playlist-id',
            playlistUrl:
              'https://www.youtube.com/playlist?list=new-playlist-id',
            videosRestored: 1,
            failedVideos: [],
            preview: false,
          }),
        };
      });
    global.fetch = mockFetch;

    render(<RestoreClient />);

    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);

    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });

    const titleInput = screen.getByLabelText('Playlist Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Custom Title');

    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/backup/restore',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      expect(capturedBody).toEqual({
        snapshotJson: expect.any(String),
        previewOnly: false,
        newPlaylistTitle: 'Custom Title',
      });
    });
  });
});
