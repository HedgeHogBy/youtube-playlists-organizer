// SnapshotImport component tests
// Requirements: 11.7, 11.8

import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { SnapshotImport, readFileAsText } from './SnapshotImport';
import type { PlaylistSnapshot } from '@/lib/types';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Sample valid snapshot for testing
const createValidSnapshot = (): PlaylistSnapshot => ({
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
});

// Helper to create a mock File
function createMockFile(
  content: string,
  filename: string,
  type = 'application/json',
): File {
  return new File([content], filename, { type });
}

// Helper to create a valid JSON file
function createValidJsonFile(): File {
  const snapshot = createValidSnapshot();
  return createMockFile(JSON.stringify(snapshot), 'backup.json');
}

// Helper to create an invalid JSON file
function createInvalidJsonFile(): File {
  return createMockFile('{ invalid json }', 'invalid.json');
}

// Helper to create a file with invalid snapshot structure
function createInvalidSnapshotFile(): File {
  return createMockFile(
    JSON.stringify({ foo: 'bar' }),
    'invalid-snapshot.json',
  );
}

describe('SnapshotImport', () => {
  describe('rendering', () => {
    it('renders upload interface with drop zone', () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      expect(screen.getByText(/drag and drop/i)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /select file/i }),
      ).toBeInTheDocument();
    });

    it('renders with custom children text', () => {
      const onImport = vi.fn();
      render(
        <SnapshotImport onImport={onImport}>Choose Backup</SnapshotImport>,
      );

      expect(
        screen.getByRole('button', { name: /choose backup/i }),
      ).toBeInTheDocument();
    });

    it('is disabled when disabled prop is true', () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} disabled />);

      expect(
        screen.getByRole('button', { name: /select file/i }),
      ).toBeDisabled();
    });

    it('has hidden file input with correct accept attribute', () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      expect(fileInput).toHaveAttribute('accept', '.json,application/json');
    });

    it('applies custom className', () => {
      const onImport = vi.fn();
      const { container } = render(
        <SnapshotImport onImport={onImport} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('file selection', () => {
    it('calls onImport with valid snapshot when valid file is selected', async () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createValidJsonFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(onImport).toHaveBeenCalledTimes(1);
      });

      const calledSnapshot = onImport.mock.calls[0][0];
      expect(calledSnapshot.playlistId).toBe('PLtest123');
      expect(calledSnapshot.playlistTitle).toBe('My Test Playlist');
    });

    it('calls onImportStart when file is selected', async () => {
      const onImport = vi.fn();
      const onImportStart = vi.fn();
      render(
        <SnapshotImport onImport={onImport} onImportStart={onImportStart} />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createValidJsonFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(onImportStart).toHaveBeenCalledTimes(1);
      });
    });

    it('calls onValidationError when invalid JSON is selected', async () => {
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidJsonFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledTimes(1);
      });

      expect(onImport).not.toHaveBeenCalled();
    });

    it('calls onValidationError when snapshot structure is invalid', async () => {
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidSnapshotFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledTimes(1);
      });

      const errors = onValidationError.mock.calls[0][0];
      expect(errors.length).toBeGreaterThan(0);
      expect(onImport).not.toHaveBeenCalled();
    });

    it('displays validation errors when import fails', async () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidSnapshotFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(screen.getByText(/validation failed/i)).toBeInTheDocument();
      });
    });

    it('allows dismissing error messages', async () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidSnapshotFile();

      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(screen.getByText(/validation failed/i)).toBeInTheDocument();
      });

      const dismissButton = screen.getByRole('button', { name: /dismiss/i });
      fireEvent.click(dismissButton);

      expect(screen.queryByText(/validation failed/i)).not.toBeInTheDocument();
    });
  });

  describe('drag and drop', () => {
    it('shows visual feedback on drag over', () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);

      const dropZone = container.querySelector('[class*="border-dashed"]');
      expect(dropZone).toBeInTheDocument();

      fireEvent.dragOver(dropZone!);

      expect(dropZone).toHaveClass('border-primary');
    });

    it('removes visual feedback on drag leave', () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);

      const dropZone = container.querySelector('[class*="border-dashed"]');

      fireEvent.dragOver(dropZone!);
      expect(dropZone).toHaveClass('border-primary');

      fireEvent.dragLeave(dropZone!);
      expect(dropZone).not.toHaveClass('border-primary');
    });

    it('processes dropped file', async () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);

      const dropZone = container.querySelector('[class*="border-dashed"]');
      const file = createValidJsonFile();

      const dataTransfer = {
        files: [file],
      };

      fireEvent.drop(dropZone!, { dataTransfer });

      await waitFor(() => {
        expect(onImport).toHaveBeenCalledTimes(1);
      });
    });

    it('rejects non-JSON files on drop', async () => {
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      const { container } = render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );

      const dropZone = container.querySelector('[class*="border-dashed"]');
      const file = new File(['content'], 'file.txt', { type: 'text/plain' });

      const dataTransfer = {
        files: [file],
      };

      fireEvent.drop(dropZone!, { dataTransfer });

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledWith([
          'Please select a JSON file',
        ]);
      });

      expect(onImport).not.toHaveBeenCalled();
    });

    it('does not process drop when disabled', async () => {
      const onImport = vi.fn();
      const { container } = render(
        <SnapshotImport onImport={onImport} disabled />,
      );

      const dropZone = container.querySelector('[class*="border-dashed"]');
      const file = createValidJsonFile();

      const dataTransfer = {
        files: [file],
      };

      fireEvent.drop(dropZone!, { dataTransfer });

      // Wait a bit to ensure no async processing happens
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(onImport).not.toHaveBeenCalled();
    });
  });
});

describe('readFileAsText', () => {
  it('reads file content as text', async () => {
    const content = 'test content';
    const file = new File([content], 'test.txt', { type: 'text/plain' });

    const result = await readFileAsText(file);

    expect(result).toBe(content);
  });

  it('reads JSON file content', async () => {
    const snapshot = createValidSnapshot();
    const content = JSON.stringify(snapshot);
    const file = new File([content], 'test.json', { type: 'application/json' });

    const result = await readFileAsText(file);

    expect(result).toBe(content);
    expect(JSON.parse(result)).toEqual(snapshot);
  });
});
