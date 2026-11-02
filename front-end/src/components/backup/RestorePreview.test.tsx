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
  it('returns invalid status for null snapshot with empty warnings and hashValid false', () => {
    const status = getValidationStatus(null);

    expect(status.isValid).toBe(false);
    expect(status.errors).toEqual(['No snapshot provided']);
    expect(status.warnings).toEqual([]);
    expect(status.hashValid).toBe(false);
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

  it('enforces exact 30-day boundary for old snapshot warning and exact warning messages', () => {
    // Exactly 30 days old -> daysSinceCreation === 30 (not > 30), so NO warning
    const date30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 + 5000);
    const snap30 = createValidSnapshot({ createdAt: date30.toISOString() });
    const status30 = getValidationStatus(snap30);
    expect(status30.warnings).toEqual([]);

    // 31 days old -> warning with exact days count
    const date31 = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000 - 5000);
    const snap31 = createValidSnapshot({ createdAt: date31.toISOString() });
    const status31 = getValidationStatus(snap31);
    expect(status31.warnings).toContain(
      'Snapshot is 31 days old - videos may have changed',
    );

    // Hash mismatch exact string
    const badHashSnap = createSnapshotWithInvalidHash();
    const statusBadHash = getValidationStatus(badHashSnap);
    expect(statusBadHash.warnings).toContain(
      'Content hash mismatch - snapshot may have been modified',
    );
  });

  it('formats dates with full month, year, day, hour, and minute options', async () => {
    const { formatDate } = await import('./restore-preview/utils');
    const iso = '2024-01-15T10:30:00.000Z';
    const expected = new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const defaultShort = new Date(iso).toLocaleDateString(undefined, {});
    expect(formatDate(iso)).toBe(expected);
    expect(formatDate(iso)).not.toBe(defaultShort);
  });

  it('renders empty state and card root with expected classes, hides video list when 0 videos, and updates memo/callbacks on rerender', () => {
    const { container, rerender } = render(
      <RestorePreview snapshot={null} className="empty-custom" />,
    );
    expect(container.firstElementChild).toHaveClass(
      'flex',
      'flex-col',
      'items-center',
      'justify-center',
      'rounded-lg',
      'border',
      'border-dashed',
      'p-8',
      'text-center',
      'empty-custom',
    );

    // 0 videos snapshot
    const emptyVideosSnap = createValidSnapshot({
      videos: [],
      contentHash: generateContentHash([]),
    });
    const onConfirm1 = vi.fn();
    const onConfirm2 = vi.fn();

    rerender(
      <RestorePreview
        snapshot={emptyVideosSnap}
        onConfirm={onConfirm1}
        className="card-custom"
      />,
    );

    expect(container.firstElementChild).toHaveClass(
      'flex',
      'flex-col',
      'gap-4',
      'rounded-lg',
      'border',
      'bg-card',
      'p-4',
      'card-custom',
    );
    expect(screen.getByText('0 videos')).toBeInTheDocument();
    expect(screen.queryByText('Videos to restore')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /restore 0 videos/i }),
    ).toBeInTheDocument();

    // Rerender with a 2-video valid snapshot and updated onConfirm callback
    const validSnap2 = createValidSnapshot();
    rerender(<RestorePreview snapshot={validSnap2} onConfirm={onConfirm2} />);

    expect(screen.getByText('Videos to restore')).toBeInTheDocument();
    expect(screen.getByAltText('Test Video 1 thumbnail')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /restore 2 videos/i }));
    expect(onConfirm2).toHaveBeenCalledWith(validSnap2);
    expect(onConfirm1).not.toHaveBeenCalled();
  });

  it('hides Validation errors when only warnings exist, hides Warnings when only errors exist, and handles exact 5 vs >5 errors boundary', async () => {
    const { ValidationStatusDisplay } =
      await import('./restore-preview/ValidationStatusDisplay');

    // Only warnings, 0 errors -> should NOT show "Validation errors"
    const { rerender, container } = render(
      <ValidationStatusDisplay
        status={{
          isValid: true,
          errors: [],
          warnings: ['One warning'],
          hashValid: false,
        }}
      />,
    );
    expect(screen.getByText('Warnings')).toBeInTheDocument();
    expect(screen.getByText('One warning')).toBeInTheDocument();
    expect(screen.queryByText('Validation errors')).not.toBeInTheDocument();

    // Exactly 5 errors, 0 warnings -> should show all 5 errors, NO "...and X more errors", and NO "Warnings"
    const fiveErrors = ['Err 1', 'Err 2', 'Err 3', 'Err 4', 'Err 5'];
    rerender(
      <ValidationStatusDisplay
        status={{
          isValid: false,
          errors: fiveErrors,
          warnings: [],
          hashValid: true,
        }}
      />,
    );
    expect(screen.getByText('Validation errors')).toBeInTheDocument();
    expect(screen.queryByText('Warnings')).not.toBeInTheDocument();
    expect(screen.queryByText(/more errors/)).not.toBeInTheDocument();
    expect(container.querySelectorAll('li')).toHaveLength(5);

    // 7 errors -> slices first 5 and shows "...and 2 more errors" (total 6 li elements)
    const sevenErrors = [
      'Err 1',
      'Err 2',
      'Err 3',
      'Err 4',
      'Err 5',
      'Err 6',
      'Err 7',
    ];
    rerender(
      <ValidationStatusDisplay
        status={{
          isValid: false,
          errors: sevenErrors,
          warnings: [],
          hashValid: true,
        }}
      />,
    );
    expect(screen.getByText('...and 2 more errors')).toBeInTheDocument();
    expect(screen.queryByText('Err 6')).not.toBeInTheDocument();
    expect(container.querySelectorAll('li')).toHaveLength(6);
  });

  it('disables restore button, prevents onConfirm, and truncates >5 validation errors when snapshot is invalid', () => {
    const onConfirm = vi.fn();
    // Create an invalid snapshot with > 5 validation errors
    const invalidSnapshot = {
      playlistId: '',
      playlistTitle: 123 as unknown as string,
      createdAt: 'invalid-date',
      contentHash: 'short',
      videos: [
        {
          videoId: '',
          playlistItemId: '',
          title: 123 as unknown as string,
          position: -1,
          metadata: {
            videoId: 1 as unknown as string,
            title: 2 as unknown as string,
            description: 3 as unknown as string,
            tags: 'not-array' as unknown as string[],
            channelName: 'Channel',
            channelCategory: 5 as unknown as string,
          },
        },
      ],
    } as PlaylistSnapshot;

    const { container } = render(
      <RestorePreview
        snapshot={invalidSnapshot}
        onConfirm={onConfirm}
        maxHeight={100}
      />,
    );

    expect(screen.getByText('Validation errors')).toBeInTheDocument();
    expect(
      screen.getByText('playlistId must be a non-empty string'),
    ).toBeInTheDocument();
    expect(screen.getByText(/\.\.\.and \d+ more errors/)).toBeInTheDocument();

    const restoreBtn = screen.getByRole('button', { name: /restore 1 video/i });
    expect(restoreBtn).toBeDisabled();
    fireEvent.click(restoreBtn);
    expect(onConfirm).not.toHaveBeenCalled();

    // Verify ScrollArea height calculation: Math.min(maxHeight=100, 1 * 76 + 16 = 92) => 92px
    const scrollArea = container.querySelector('[style*="height: 92px"]');
    expect(scrollArea).toBeInTheDocument();

    // Verify image onError hides broken thumbnail in VideoPreviewItem
    const img = container.querySelector('img') as HTMLImageElement;
    expect(img).toBeInTheDocument();
    expect(decodeURIComponent(img.getAttribute('src') || '')).toContain(
      'https://i.ytimg.com/vi/',
    );
    fireEvent.error(img);
    expect(img.style.display).toBe('none');
  });

  it('manages state transitions accurately via useRestorePreview hook', async () => {
    const { useRestorePreview } =
      await import('./restore-preview/RestorePreview');
    const { renderHook, act } = await import('@testing-library/react');

    const { result } = renderHook(() => useRestorePreview());

    expect(result.current.snapshot).toBeNull();
    expect(result.current.isRestoring).toBe(false);
    expect(result.current.canRestore).toBe(false);
    expect(result.current.validationStatus.isValid).toBe(false);

    const validSnap = createValidSnapshot();
    act(() => {
      result.current.loadSnapshot(validSnap);
    });

    expect(result.current.snapshot).toEqual(validSnap);
    expect(result.current.validationStatus.isValid).toBe(true);
    expect(result.current.canRestore).toBe(true);

    act(() => {
      result.current.startRestore();
    });
    expect(result.current.isRestoring).toBe(true);
    expect(result.current.canRestore).toBe(false);

    act(() => {
      result.current.finishRestore();
    });
    expect(result.current.isRestoring).toBe(false);
    expect(result.current.canRestore).toBe(true);

    act(() => {
      result.current.clearSnapshot();
    });
    expect(result.current.snapshot).toBeNull();
    expect(result.current.canRestore).toBe(false);
  });
});
