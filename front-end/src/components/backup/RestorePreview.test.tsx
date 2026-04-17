// RestorePreview component tests
// Requirements: 11.8

import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { RestorePreview, getValidationStatus } from './RestorePreview';
import type { PlaylistSnapshot } from '@/lib/types';
import { generateContentHash } from '@/lib/backup';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Sample valid snapshot for testing
const createValidSnapshot = (
  overrides?: Partial<PlaylistSnapshot>,
): PlaylistSnapshot => {
  const videos = [
    {
      videoId: 'video123abc',
      playlistItemId: 'item123',
      title: 'Test Video 1',
      position: 0,
      metadata: {
        videoId: 'video123abc',
        title: 'Test Video 1',
        description: 'A test video',
        tags: ['test'],
        channelName: 'Test Channel',
        channelCategory: 'Education',
      },
    },
    {
      videoId: 'video456def',
      playlistItemId: 'item456',
      title: 'Test Video 2',
      position: 1,
      metadata: {
        videoId: 'video456def',
        title: 'Test Video 2',
        description: 'Another test video',
        tags: ['test', 'demo'],
        channelName: 'Another Channel',
        channelCategory: 'Entertainment',
      },
    },
  ];

  const contentHash = generateContentHash(videos.map((v) => v.videoId));

  return {
    playlistId: 'PLtest123',
    playlistTitle: 'My Test Playlist',
    createdAt: new Date().toISOString(),
    videos,
    contentHash,
    ...overrides,
  };
};

// Create an old snapshot (> 30 days)
const createOldSnapshot = (): PlaylistSnapshot => {
  const oldDate = new Date();
  oldDate.setDate(oldDate.getDate() - 45);
  return createValidSnapshot({ createdAt: oldDate.toISOString() });
};

// Create a snapshot with invalid hash (hash doesn't match video IDs)
const createSnapshotWithInvalidHash = (): PlaylistSnapshot => {
  // Create a valid snapshot first, then modify the hash to be different
  const snapshot = createValidSnapshot();
  // Use a different but valid hex hash that doesn't match the video IDs
  return { ...snapshot, contentHash: 'a'.repeat(64) };
};

describe('RestorePreview', () => {
  describe('rendering', () => {
    it('renders empty state when no snapshot is provided', () => {
      render(<RestorePreview snapshot={null} />);

      expect(screen.getByText(/no snapshot loaded/i)).toBeInTheDocument();
      expect(screen.getByText(/import a backup file/i)).toBeInTheDocument();
    });

    it('renders snapshot details when snapshot is provided', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} />);

      expect(screen.getByText('My Test Playlist')).toBeInTheDocument();
      expect(screen.getByText('2 videos')).toBeInTheDocument();
    });

    it('renders video list with correct video count', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} />);

      expect(screen.getByText('Test Video 1')).toBeInTheDocument();
      expect(screen.getByText('Test Video 2')).toBeInTheDocument();
      expect(screen.getByText('Test Channel')).toBeInTheDocument();
      expect(screen.getByText('Another Channel')).toBeInTheDocument();
    });

    it('renders position numbers for videos', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} />);

      // Position numbers are 1-indexed in display
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('applies custom className', () => {
      const snapshot = createValidSnapshot();
      const { container } = render(
        <RestorePreview snapshot={snapshot} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });

    it('shows singular "video" for single video snapshot', () => {
      const snapshot = createValidSnapshot({
        videos: [
          {
            videoId: 'video123abc',
            playlistItemId: 'item123',
            title: 'Single Video',
            position: 0,
            metadata: {
              videoId: 'video123abc',
              title: 'Single Video',
              description: 'A test video',
              tags: ['test'],
              channelName: 'Test Channel',
              channelCategory: 'Education',
            },
          },
        ],
        contentHash: generateContentHash(['video123abc']),
      });
      render(<RestorePreview snapshot={snapshot} />);

      expect(screen.getByText('1 video')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /restore 1 video/i }),
      ).toBeInTheDocument();
    });
  });

  describe('validation status', () => {
    it('shows valid status for valid snapshot', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} />);

      expect(
        screen.getByText(/valid and ready to restore/i),
      ).toBeInTheDocument();
    });

    it('shows warning for old snapshot (> 30 days)', () => {
      const snapshot = createOldSnapshot();
      render(<RestorePreview snapshot={snapshot} />);

      expect(screen.getByText(/warnings/i)).toBeInTheDocument();
      expect(screen.getByText(/days old/i)).toBeInTheDocument();
    });

    it('shows warning for invalid content hash', () => {
      const snapshot = createSnapshotWithInvalidHash();
      render(<RestorePreview snapshot={snapshot} />);

      expect(screen.getByText(/warnings/i)).toBeInTheDocument();
      expect(screen.getByText(/content hash mismatch/i)).toBeInTheDocument();
    });
  });

  describe('actions', () => {
    it('calls onConfirm when restore button is clicked', () => {
      const snapshot = createValidSnapshot();
      const onConfirm = vi.fn();
      render(<RestorePreview snapshot={snapshot} onConfirm={onConfirm} />);

      const restoreButton = screen.getByRole('button', {
        name: /restore 2 videos/i,
      });
      fireEvent.click(restoreButton);

      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(onConfirm).toHaveBeenCalledWith(snapshot);
    });

    it('calls onCancel when cancel button is clicked', () => {
      const snapshot = createValidSnapshot();
      const onCancel = vi.fn();
      render(<RestorePreview snapshot={snapshot} onCancel={onCancel} />);

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      fireEvent.click(cancelButton);

      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('disables restore button when isRestoring is true', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} isRestoring />);

      const restoreButton = screen.getByRole('button', { name: /restoring/i });
      expect(restoreButton).toBeDisabled();
    });

    it('disables cancel button when isRestoring is true', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} isRestoring />);

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      expect(cancelButton).toBeDisabled();
    });

    it('shows loading state when isRestoring is true', () => {
      const snapshot = createValidSnapshot();
      render(<RestorePreview snapshot={snapshot} isRestoring />);

      expect(screen.getByText(/restoring/i)).toBeInTheDocument();
    });
  });
});

describe('getValidationStatus', () => {
  it('returns invalid status for null snapshot', () => {
    const status = getValidationStatus(null);

    expect(status.isValid).toBe(false);
    expect(status.errors).toContain('No snapshot provided');
  });

  it('returns valid status for valid snapshot', () => {
    const snapshot = createValidSnapshot();
    const status = getValidationStatus(snapshot);

    expect(status.isValid).toBe(true);
    expect(status.errors).toHaveLength(0);
    expect(status.hashValid).toBe(true);
  });

  it('returns warning for old snapshot', () => {
    const snapshot = createOldSnapshot();
    const status = getValidationStatus(snapshot);

    expect(status.isValid).toBe(true);
    expect(status.warnings.length).toBeGreaterThan(0);
    expect(status.warnings.some((w) => w.includes('days old'))).toBe(true);
  });

  it('returns warning for invalid content hash', () => {
    const snapshot = createSnapshotWithInvalidHash();
    const status = getValidationStatus(snapshot);

    expect(status.isValid).toBe(true);
    expect(status.hashValid).toBe(false);
    expect(status.warnings.some((w) => w.includes('hash mismatch'))).toBe(true);
  });
});
