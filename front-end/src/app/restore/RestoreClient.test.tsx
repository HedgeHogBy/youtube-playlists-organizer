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
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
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
                  tags: [],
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

  it('renders import section initially', () => {
    render(<RestoreClient />);
    
    expect(screen.getByText('Restore Playlist')).toBeInTheDocument();
    expect(screen.getByText('Import a backup file to restore your playlist')).toBeInTheDocument();
    expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();
  });

  it('displays preview after valid snapshot import', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);
    
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
      expect(screen.getByText('Snapshot: Test Playlist')).toBeInTheDocument();
      expect(screen.getByText('Videos: 1')).toBeInTheDocument();
    });
  });

  it('displays validation errors for invalid snapshot', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);
    
    const importButton = screen.getByText('Import Invalid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByText('Invalid Backup File')).toBeInTheDocument();
      expect(screen.getByText(/Invalid JSON format/)).toBeInTheDocument();
    });
  });

  it('allows customizing playlist title', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);
    
    // Import snapshot
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    // Find and update title input
    const titleInput = screen.getByLabelText('Playlist Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'My Custom Title');
    
    expect(titleInput).toHaveValue('My Custom Title');
  });

  it('executes restoration successfully', async () => {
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
    
    // Import snapshot
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    // Confirm restore
    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);
    
    await waitFor(() => {
      expect(screen.getByText('Restoration Complete')).toBeInTheDocument();
      expect(screen.getByText(/1 video restored/)).toBeInTheDocument();
    });
  });

  it('displays failed videos after partial restoration', async () => {
    const user = userEvent.setup();
    const mockResponse = {
      success: false,
      playlistId: 'new-playlist-id',
      playlistUrl: 'https://www.youtube.com/playlist?list=new-playlist-id',
      videosRestored: 0,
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
    
    // Import and restore
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);
    
    await waitFor(() => {
      expect(screen.getByText('Restoration Complete')).toBeInTheDocument();
      expect(screen.getByText('Failed Videos (1)')).toBeInTheDocument();
      expect(screen.getByText('Video 1')).toBeInTheDocument();
      expect(screen.getByText('Video not found')).toBeInTheDocument();
    });
  });

  it('handles restoration errors', async () => {
    const user = userEvent.setup();
    
    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Network error' }),
    });
    
    render(<RestoreClient />);
    
    // Import snapshot
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    // Confirm restore
    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);
    
    await waitFor(() => {
      expect(screen.getByText('Restoration Error')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('allows canceling preview', async () => {
    const user = userEvent.setup();
    render(<RestoreClient />);
    
    // Import snapshot
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    // Cancel
    const cancelButton = screen.getByText('Cancel');
    await user.click(cancelButton);
    
    await waitFor(() => {
      expect(screen.queryByTestId('restore-preview')).not.toBeInTheDocument();
      expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();
    });
  });

  it('allows starting new restoration after completion', async () => {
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
    
    // Import and restore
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
    
    // Start new restoration
    const startNewButton = screen.getByText('Restore Another Playlist');
    await user.click(startNewButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Restoration Complete')).not.toBeInTheDocument();
      expect(screen.getByTestId('snapshot-import')).toBeInTheDocument();
    });
  });

  it('sends correct API request with custom title', async () => {
    const user = userEvent.setup();
    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        playlistId: 'new-playlist-id',
        playlistUrl: 'https://www.youtube.com/playlist?list=new-playlist-id',
        videosRestored: 1,
        failedVideos: [],
        preview: false,
      }),
    });
    global.fetch = mockFetch;
    
    render(<RestoreClient />);
    
    // Import snapshot
    const importButton = screen.getByText('Import Valid Snapshot');
    await user.click(importButton);
    
    await waitFor(() => {
      expect(screen.getByTestId('restore-preview')).toBeInTheDocument();
    });
    
    // Update title
    const titleInput = screen.getByLabelText('Playlist Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Custom Title');
    
    // Confirm restore
    const confirmButton = screen.getByText('Confirm Restore');
    await user.click(confirmButton);
    
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/backup/restore',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('Custom Title'),
        })
      );
    });
  });
});
