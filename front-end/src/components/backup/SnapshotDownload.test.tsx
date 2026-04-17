// SnapshotDownload component tests
// Requirements: 11.2

import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { SnapshotDownload, generateFilename } from './SnapshotDownload';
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
    it('renders download button with default text', () => {
      const snapshot = createMockSnapshot();
      render(<SnapshotDownload snapshot={snapshot} />);

      expect(
        screen.getByRole('button', { name: /download backup/i }),
      ).toBeInTheDocument();
    });

    it('renders with custom children text', () => {
      const snapshot = createMockSnapshot();
      render(
        <SnapshotDownload snapshot={snapshot}>Save Backup</SnapshotDownload>,
      );

      // The button has aria-label set, so we need to find by text content
      const button = screen.getByRole('button');
      expect(button).toHaveTextContent('Save Backup');
    });

    it('is disabled when snapshot is null', () => {
      render(<SnapshotDownload snapshot={null} />);

      expect(screen.getByRole('button')).toBeDisabled();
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
    it('calls onDownloadStart and onDownloadComplete callbacks', () => {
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

      fireEvent.click(screen.getByRole('button'));

      expect(onDownloadStart).toHaveBeenCalledTimes(1);
      expect(onDownloadComplete).toHaveBeenCalledTimes(1);
    });

    it('creates blob URL for download', () => {
      const snapshot = createMockSnapshot();

      render(<SnapshotDownload snapshot={snapshot} />);

      fireEvent.click(screen.getByRole('button'));

      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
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
