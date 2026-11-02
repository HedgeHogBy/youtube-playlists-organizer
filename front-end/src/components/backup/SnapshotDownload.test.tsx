// SnapshotDownload component tests
// Requirements: 11.2

import {
  render,
  screen,
  fireEvent,
  cleanup,
  renderHook,
  act,
} from '@testing-library/react';
import {
  SnapshotDownload,
  generateFilename,
  useSnapshotDownload,
} from './SnapshotDownload';
import { exportSnapshot } from '@/lib/backup';
import type { PlaylistSnapshot } from '@/lib/types';

// Mock URL.createObjectURL and URL.revokeObjectURL
const mockCreateObjectURL = vi.fn(() => 'blob:mock-url');
const mockRevokeObjectURL = vi.fn();

// Store original methods
const originalCreateObjectURL = global.URL.createObjectURL;
const originalRevokeObjectURL = global.URL.revokeObjectURL;
const originalClick = HTMLAnchorElement.prototype.click;

beforeAll(() => {
  global.URL.createObjectURL = mockCreateObjectURL;
  global.URL.revokeObjectURL = mockRevokeObjectURL;
  HTMLAnchorElement.prototype.click = vi.fn();
});

afterAll(() => {
  global.URL.createObjectURL = originalCreateObjectURL;
  global.URL.revokeObjectURL = originalRevokeObjectURL;
  HTMLAnchorElement.prototype.click = originalClick;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Sample snapshot for testing
const createMockSnapshot = (
  overrides?: Partial<PlaylistSnapshot>,
): PlaylistSnapshot => ({
  playlistId: 'PLtest123',
  playlistTitle: 'My Test Playlist',
  createdAt: '2024-01-15T10:30:00.000Z',
  videos: [
    {
      videoId: 'video123',
      playlistItemId: 'item123',
      title: 'Test Video 1',
      position: 0,
      metadata: {
        videoId: 'video123',
        title: 'Test Video 1',
        description: 'A test video',
        tags: ['test'],
        channelName: 'Test Channel',
        channelCategory: 'Education',
      },
    },
  ],
  contentHash: 'a'.repeat(64),
  ...overrides,
});

describe('SnapshotDownload', () => {
  describe('rendering', () => {
    it('renders download button with default text and gap-2 class', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} />);

      const button = screen.getByRole('button', { name: /download backup/i });
      expect(button).toBeInTheDocument();
      expect(button).toHaveTextContent('Download Backup');
      expect(button).toHaveClass('gap-2');
    });

    it('renders with custom children text', () => {
      const snapshot = createMockSnapshot();
      render(
        <SnapshotDownload snapshot={snapshot}>Save Backup</SnapshotDownload>,
      );

      const button = screen.getByRole('button');
      expect(button).toHaveTextContent('Save Backup');
    });

    it('is disabled and has fallback aria-label when snapshot is null', () => {
      render(<SnapshotDownload snapshot={null} />);

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-label', 'Download backup');
    });

    it('is disabled when disabled prop is true', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} disabled />);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('has correct aria-label with playlist title', () => {
      const snapshot = createMockSnapshot({
        playlistTitle: 'My Awesome Playlist',
      });
      render(<SnapshotDownload snapshot={snapshot} />);

      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-label',
        'Download backup for My Awesome Playlist',
      );
    });
  });

  describe('download functionality', () => {
    it('calls onDownloadStart and onDownloadComplete callbacks and resets downloading state', () => {
      const snapshot = createMockSnapshot();
      const onDownloadStart = vi.fn();
      const onDownloadComplete = vi.fn();

      render(
        <SnapshotDownload
          snapshot={snapshot}
          onDownloadStart={onDownloadStart}
          onDownloadComplete={onDownloadComplete}
        />,
      );

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onDownloadStart).toHaveBeenCalledTimes(1);
      expect(onDownloadComplete).toHaveBeenCalledTimes(1);
      expect(button).not.toBeDisabled();
      expect(button).toHaveTextContent('Download Backup');
    });

    it('creates application/json blob with exported snapshot, clicks anchor, and removes anchor from DOM', async () => {
      const snapshot = createMockSnapshot();

      render(<SnapshotDownload snapshot={snapshot} />);

      fireEvent.click(screen.getByRole('button'));

      expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
      const blobArg = (
        mockCreateObjectURL.mock.calls[0] as unknown as [Blob]
      )[0];
      expect(blobArg).toBeInstanceOf(Blob);
      expect(blobArg.type).toBe('application/json');
      expect(blobArg.size).toBe(exportSnapshot(snapshot).length);

      expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
      expect(document.body.querySelectorAll('a')).toHaveLength(0);
      expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    });

    it('calls onDownloadError when snapshot is null and click handler is invoked', () => {
      const onDownloadError = vi.fn();
      render(
        <SnapshotDownload snapshot={null} onDownloadError={onDownloadError} />,
      );

      const button = screen.getByRole('button') as HTMLButtonElement;
      const reactPropsKey = Object.keys(button).find((key) =>
        key.startsWith('__reactProps$'),
      );
      if (reactPropsKey) {
        (button as unknown as Record<string, { onClick?: () => void }>)[
          reactPropsKey
        ]?.onClick?.();
      }

      expect(onDownloadError).toHaveBeenCalledTimes(1);
      expect(onDownloadError.mock.calls[0][0]).toEqual(
        new Error('No snapshot available to download'),
      );
    });

    it('calls onDownloadError when downloadFile throws an Error or non-Error and resets downloading state', () => {
      const snapshot = createMockSnapshot();
      const onDownloadError = vi.fn();

      mockCreateObjectURL.mockImplementationOnce(() => {
        throw new Error('Disk full');
      });

      render(
        <SnapshotDownload
          snapshot={snapshot}
          onDownloadError={onDownloadError}
        />,
      );
      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onDownloadError).toHaveBeenCalledWith(new Error('Disk full'));
      expect(button).not.toBeDisabled();
      expect(button).toHaveTextContent('Download Backup');

      mockCreateObjectURL.mockImplementationOnce(() => {
        throw 'unexpected string failure';
      });
      fireEvent.click(button);

      expect(onDownloadError).toHaveBeenLastCalledWith(
        new Error('Failed to download snapshot'),
      );
    });

    it('uses updated props after rerender', () => {
      const snapshot = createMockSnapshot();
      const onComplete1 = vi.fn();
      const onComplete2 = vi.fn();

      const { rerender } = render(
        <SnapshotDownload
          snapshot={snapshot}
          onDownloadComplete={onComplete1}
        />,
      );

      rerender(
        <SnapshotDownload
          snapshot={snapshot}
          onDownloadComplete={onComplete2}
        />,
      );

      fireEvent.click(screen.getByRole('button'));
      expect(onComplete2).toHaveBeenCalledTimes(1);
      expect(onComplete1).not.toHaveBeenCalled();
    });
  });

  describe('button variants', () => {
    it('applies outline variant by default', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('border');
    });

    it('applies custom variant', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} variant="default" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('bg-primary');
    });

    it('applies custom size', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} size="lg" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-11');
    });

    it('applies custom className', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} className="custom-class" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('custom-class');
    });
  });
});

describe('useSnapshotDownload', () => {
  it('downloads snapshot successfully and manages state', () => {
    const snapshot = createMockSnapshot();
    const { result } = renderHook(() => useSnapshotDownload());

    expect(result.current.isDownloading).toBe(false);
    expect(result.current.error).toBeNull();

    let success = false;
    act(() => {
      success = result.current.download(snapshot, 'custom-hook-name');
    });

    expect(success).toBe(true);
    expect(result.current.isDownloading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
  });

  it('captures Error and non-Error failures and supports clearError', () => {
    const snapshot = createMockSnapshot();
    const { result } = renderHook(() => useSnapshotDownload());

    mockCreateObjectURL.mockImplementationOnce(() => {
      throw new Error('Hook blob error');
    });

    let success = true;
    act(() => {
      success = result.current.download(snapshot);
    });

    expect(success).toBe(false);
    expect(result.current.isDownloading).toBe(false);
    expect(result.current.error).toEqual(new Error('Hook blob error'));

    act(() => {
      result.current.clearError();
    });
    expect(result.current.error).toBeNull();

    // Non-Error throw
    mockCreateObjectURL.mockImplementationOnce(() => {
      throw 'non-error failure';
    });

    act(() => {
      success = result.current.download(snapshot);
    });

    expect(success).toBe(false);
    expect(result.current.isDownloading).toBe(false);
    expect(result.current.error).toEqual(
      new Error('Failed to download snapshot'),
    );

    // Subsequent successful download clears previous error
    act(() => {
      success = result.current.download(snapshot);
    });
    expect(success).toBe(true);
    expect(result.current.error).toBeNull();
  });
});

describe('generateFilename', () => {
  it('generates filename from playlist title and date', () => {
    const snapshot = createMockSnapshot({
      playlistTitle: 'My Test Playlist',
      createdAt: '2024-01-15T10:30:00.000Z',
    });

    const filename = generateFilename(snapshot);

    expect(filename).toBe('my-test-playlist_backup_2024-01-15.json');
  });

  it('uses custom filename when provided', () => {
    const snapshot = createMockSnapshot();

    const filename = generateFilename(snapshot, 'custom-backup');

    expect(filename).toBe('custom-backup.json');
  });

  it('sanitizes special characters in playlist title', () => {
    const snapshot = createMockSnapshot({
      playlistTitle: 'My Playlist! @#$% (2024)',
      createdAt: '2024-01-15T10:30:00.000Z',
    });

    const filename = generateFilename(snapshot);

    expect(filename).toBe('my-playlist-2024_backup_2024-01-15.json');
  });

  it('truncates long playlist titles', () => {
    const snapshot = createMockSnapshot({
      playlistTitle: 'A'.repeat(100),
      createdAt: '2024-01-15T10:30:00.000Z',
    });

    const filename = generateFilename(snapshot);

    // Title should be truncated to 50 chars
    expect(filename.length).toBeLessThan(100);
    expect(filename).toContain('_backup_2024-01-15.json');
  });

  it('handles empty playlist title', () => {
    const snapshot = createMockSnapshot({
      playlistTitle: '',
      createdAt: '2024-01-15T10:30:00.000Z',
    });

    const filename = generateFilename(snapshot);

    expect(filename).toBe('_backup_2024-01-15.json');
  });
});
