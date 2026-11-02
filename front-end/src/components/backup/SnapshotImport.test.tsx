// SnapshotImport component tests
// Requirements: 11.7, 11.8

import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  renderHook,
  act,
} from '@testing-library/react';
import {
  SnapshotImport,
  readFileAsText,
  useSnapshotImport,
} from './SnapshotImport';
import * as backupModule from '@/lib/backup';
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

// Helper to simulate selecting a file in the hidden input.
function selectFile(input: HTMLElement, file: File): string[] {
  const assigned: string[] = [];
  Object.defineProperty(input, 'value', {
    configurable: true,
    get: () => assigned[assigned.length - 1] ?? '',
    set: (value: unknown) => {
      assigned.push(String(value));
    },
  });
  fireEvent.change(input, { target: { files: [file] } });
  return assigned;
}

describe('SnapshotImport', () => {
  describe('rendering', () => {
    it('renders upload interface with drop zone and default classes', () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);

      expect(container.firstChild).toHaveClass('flex', 'flex-col', 'gap-2');
      expect(screen.getByText(/drag and drop/i)).toBeInTheDocument();
      const btn = screen.getByRole('button', { name: /select file/i });
      expect(btn).toBeInTheDocument();
      expect(btn).not.toBeDisabled();

      const dropZone = container.querySelector(
        '[class*="border-dashed"]',
      ) as HTMLElement;
      expect(dropZone).toHaveClass('border-muted-foreground/25');
      expect(dropZone).not.toHaveClass('border-primary');
      expect(dropZone).not.toHaveClass('cursor-not-allowed', 'opacity-50');
      expect(dropZone).not.toHaveClass('border-destructive/50');
      expect(screen.queryByText(/validation failed/i)).not.toBeInTheDocument();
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
      const { container } = render(
        <SnapshotImport onImport={onImport} disabled />,
      );

      expect(
        screen.getByRole('button', { name: /select file/i }),
      ).toBeDisabled();
      expect(screen.getByLabelText(/upload snapshot file/i)).toBeDisabled();
      const dropZone = container.querySelector(
        '[class*="border-dashed"]',
      ) as HTMLElement;
      expect(dropZone).toHaveClass('cursor-not-allowed', 'opacity-50');
    });

    it('has hidden file input with correct accept attribute and triggers click on button click', () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(
        /upload snapshot file/i,
      ) as HTMLInputElement;
      expect(fileInput).toHaveAttribute('accept', '.json,application/json');
      expect(fileInput).not.toBeDisabled();

      const clickSpy = vi.spyOn(fileInput, 'click');
      fireEvent.click(screen.getByRole('button', { name: /select file/i }));
      expect(clickSpy).toHaveBeenCalledTimes(1);
      clickSpy.mockRestore();
    });

    it('applies custom className', () => {
      const onImport = vi.fn();
      const { container } = render(
        <SnapshotImport onImport={onImport} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('file selection and states', () => {
    it('shows loading state while reading file and transitions to success', async () => {
      let triggerLoad!: () => void;
      const OriginalFileReader = global.FileReader;
      class ControlledFileReader {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsText() {
          triggerLoad = () => {
            this.result = JSON.stringify(createValidSnapshot());
            this.onload?.();
          };
        }
      }
      global.FileReader = ControlledFileReader as any;

      try {
        const onImport = vi.fn();
        render(<SnapshotImport onImport={onImport} />);

        const fileInput = screen.getByLabelText(/upload snapshot file/i);
        const file = createValidJsonFile();
        selectFile(fileInput, file);

        // Assert loading state UI
        expect(
          screen.getByRole('button', { name: 'Importing...' }),
        ).toBeDisabled();
        expect(fileInput).toBeDisabled();
        expect(
          screen.getByText('Processing backup.json...'),
        ).toBeInTheDocument();

        // Finish loading
        await act(async () => {
          triggerLoad();
        });

        expect(onImport).toHaveBeenCalledTimes(1);
        expect(
          screen.getByRole('button', { name: 'Select File' }),
        ).not.toBeDisabled();
        expect(screen.getByText('Selected: backup.json')).toBeInTheDocument();
        expect(
          screen.queryByText(/validation failed/i),
        ).not.toBeInTheDocument();
      } finally {
        global.FileReader = OriginalFileReader;
      }
    });

    it('handles FileReader error during processFile and non-Error rejection', async () => {
      const OriginalFileReader = global.FileReader;
      class FailingFileReader {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsText() {
          this.onerror?.();
        }
      }
      global.FileReader = FailingFileReader as any;

      try {
        const onImport = vi.fn();
        const onValidationError = vi.fn();
        render(
          <SnapshotImport
            onImport={onImport}
            onValidationError={onValidationError}
          />,
        );

        const fileInput = screen.getByLabelText(/upload snapshot file/i);
        selectFile(fileInput, createValidJsonFile());

        await waitFor(() => {
          expect(onValidationError).toHaveBeenCalledWith([
            'Failed to read file',
          ]);
        });
        expect(screen.getByText('Failed to read file')).toBeInTheDocument();
        expect(onImport).not.toHaveBeenCalled();
      } finally {
        global.FileReader = OriginalFileReader;
      }
    });

    it('handles non-Error thrown during processFile', async () => {
      const spy = vi
        .spyOn(backupModule, 'safeImportSnapshot')
        .mockImplementationOnce(() => {
          throw 'string error';
        });
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      selectFile(fileInput, createValidJsonFile());

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledWith(['Failed to read file']);
      });
      expect(screen.getByText('Failed to read file')).toBeInTheDocument();
      spy.mockRestore();
    });

    it('calls onImport with valid snapshot when valid file is selected', async () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createValidJsonFile();

      selectFile(fileInput, file);

      await waitFor(() => {
        expect(onImport).toHaveBeenCalledTimes(1);
      });

      const calledSnapshot = onImport.mock.calls[0][0];
      expect(calledSnapshot.playlistId).toBe('PLtest123');
      expect(calledSnapshot.playlistTitle).toBe('My Test Playlist');
    });

    it('resets the input value after selection so the same file can be re-selected', () => {
      render(<SnapshotImport onImport={vi.fn()} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const assigned = selectFile(fileInput, createValidJsonFile());

      expect(assigned).toEqual(['']);
    });

    it('does not process anything when the change event has no file', () => {
      const onImport = vi.fn();
      const onImportStart = vi.fn();
      render(
        <SnapshotImport onImport={onImport} onImportStart={onImportStart} />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      Object.defineProperty(fileInput, 'value', {
        configurable: true,
        get: () => '',
        set: () => {},
      });
      fireEvent.change(fileInput, { target: { files: [] } });

      expect(onImportStart).not.toHaveBeenCalled();
      expect(onImport).not.toHaveBeenCalled();
    });

    it('calls onImportStart when file is selected', async () => {
      const onImport = vi.fn();
      const onImportStart = vi.fn();
      render(
        <SnapshotImport onImport={onImport} onImportStart={onImportStart} />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createValidJsonFile();

      selectFile(fileInput, file);

      await waitFor(() => {
        expect(onImportStart).toHaveBeenCalledTimes(1);
      });
    });

    it('calls onValidationError when invalid JSON is selected', async () => {
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      const { container } = render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidJsonFile();

      selectFile(fileInput, file);

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledTimes(1);
      });

      const dropZone = container.querySelector(
        '[class*="border-dashed"]',
      ) as HTMLElement;
      expect(dropZone).toHaveClass('border-destructive/50');
      expect(onImport).not.toHaveBeenCalled();
    });

    it('truncates error list to 5 items and shows count when > 5 errors occur, and does not show count when <= 5 errors', async () => {
      const spy = vi.spyOn(backupModule, 'safeImportSnapshot');
      spy.mockReturnValueOnce({
        snapshot: null,
        validation: {
          valid: false,
          errors: ['Err 1', 'Err 2', 'Err 3', 'Err 4', 'Err 5'],
        },
      });

      const { rerender } = render(<SnapshotImport onImport={vi.fn()} />);
      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      selectFile(fileInput, createInvalidSnapshotFile());

      await waitFor(() => {
        expect(screen.getByText('Err 5')).toBeInTheDocument();
      });
      expect(screen.queryByText(/more errors/i)).not.toBeInTheDocument();

      // Now test with 7 errors
      spy.mockReturnValueOnce({
        snapshot: null,
        validation: {
          valid: false,
          errors: [
            'Err 1',
            'Err 2',
            'Err 3',
            'Err 4',
            'Err 5',
            'Err 6',
            'Err 7',
          ],
        },
      });
      rerender(<SnapshotImport onImport={vi.fn()} />);
      selectFile(fileInput, createInvalidSnapshotFile());

      await waitFor(() => {
        expect(screen.getByText('...and 2 more errors')).toBeInTheDocument();
      });
      expect(screen.getByText('Err 1')).toBeInTheDocument();
      expect(screen.getByText('Err 5')).toBeInTheDocument();
      expect(screen.queryByText('Err 6')).not.toBeInTheDocument();

      spy.mockRestore();
    });

    it('does not render error box if status is error but errors array is empty', async () => {
      const spy = vi
        .spyOn(backupModule, 'safeImportSnapshot')
        .mockReturnValueOnce({
          snapshot: null,
          validation: { valid: false, errors: [] },
        });

      render(<SnapshotImport onImport={vi.fn()} />);
      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      selectFile(fileInput, createInvalidSnapshotFile());

      await waitFor(() => {
        expect(
          screen.getByText('Selected: invalid-snapshot.json'),
        ).toBeInTheDocument();
      });
      expect(screen.queryByText(/validation failed/i)).not.toBeInTheDocument();
      spy.mockRestore();
    });

    it('allows dismissing error messages and clears filename and errors', async () => {
      const onImport = vi.fn();
      render(<SnapshotImport onImport={onImport} />);

      const fileInput = screen.getByLabelText(/upload snapshot file/i);
      const file = createInvalidSnapshotFile();

      selectFile(fileInput, file);

      await waitFor(() => {
        expect(screen.getByText(/validation failed/i)).toBeInTheDocument();
      });
      expect(
        screen.getByText('Selected: invalid-snapshot.json'),
      ).toBeInTheDocument();

      const dismissButton = screen.getByRole('button', { name: /dismiss/i });
      fireEvent.click(dismissButton);

      expect(screen.queryByText(/validation failed/i)).not.toBeInTheDocument();
      expect(
        screen.queryByText('Selected: invalid-snapshot.json'),
      ).not.toBeInTheDocument();
    });
  });

  describe('drag and drop', () => {
    it('calls preventDefault and stopPropagation and toggles visual feedback on dragOver, dragLeave, and drop', async () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);

      const dropZone = container.querySelector(
        '[class*="border-dashed"]',
      ) as HTMLElement;
      expect(dropZone).toBeInTheDocument();

      const dragOverEvent = new Event('dragover', {
        bubbles: true,
        cancelable: true,
      });
      const overPreventSpy = vi.spyOn(dragOverEvent, 'preventDefault');
      const overStopSpy = vi.spyOn(dragOverEvent, 'stopPropagation');
      fireEvent(dropZone, dragOverEvent);

      expect(overPreventSpy).toHaveBeenCalledTimes(1);
      expect(overStopSpy).toHaveBeenCalledTimes(1);
      expect(dropZone).toHaveClass('border-primary', 'bg-primary/5');

      const dragLeaveEvent = new Event('dragleave', {
        bubbles: true,
        cancelable: true,
      });
      const leavePreventSpy = vi.spyOn(dragLeaveEvent, 'preventDefault');
      const leaveStopSpy = vi.spyOn(dragLeaveEvent, 'stopPropagation');
      fireEvent(dropZone, dragLeaveEvent);

      expect(leavePreventSpy).toHaveBeenCalledTimes(1);
      expect(leaveStopSpy).toHaveBeenCalledTimes(1);
      expect(dropZone).not.toHaveClass('border-primary');

      // Drag over again then drop to verify drop resets isDragOver to false
      fireEvent.dragOver(dropZone);
      expect(dropZone).toHaveClass('border-primary');

      const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(dropEvent, 'dataTransfer', {
        value: { files: [] },
      });
      const dropPreventSpy = vi.spyOn(dropEvent, 'preventDefault');
      const dropStopSpy = vi.spyOn(dropEvent, 'stopPropagation');
      fireEvent(dropZone, dropEvent);

      expect(dropPreventSpy).toHaveBeenCalledTimes(1);
      expect(dropStopSpy).toHaveBeenCalledTimes(1);
      expect(dropZone).not.toHaveClass('border-primary');
      expect(onImport).not.toHaveBeenCalled();
    });

    it('accepts dropped file with .json extension even if MIME type is not application/json', async () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);
      const dropZone = container.querySelector('[class*="border-dashed"]')!;

      const file = createMockFile(
        JSON.stringify(createValidSnapshot()),
        'backup.json',
        'text/plain',
      );
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

      await waitFor(() => {
        expect(onImport).toHaveBeenCalledTimes(1);
      });
    });

    it('accepts dropped file with application/json MIME type even without .json extension', async () => {
      const onImport = vi.fn();
      const { container } = render(<SnapshotImport onImport={onImport} />);
      const dropZone = container.querySelector('[class*="border-dashed"]')!;

      const file = createMockFile(
        JSON.stringify(createValidSnapshot()),
        'backup_data',
        'application/json',
      );
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

      await waitFor(() => {
        expect(onImport).toHaveBeenCalledTimes(1);
      });
    });

    it('rejects file whose name starts with .json but does not end with .json and has non-JSON MIME type', async () => {
      const onImport = vi.fn();
      const onValidationError = vi.fn();
      const { container } = render(
        <SnapshotImport
          onImport={onImport}
          onValidationError={onValidationError}
        />,
      );
      const dropZone = container.querySelector('[class*="border-dashed"]')!;

      const file = new File(['content'], '.json.txt', { type: 'text/plain' });
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

      await waitFor(() => {
        expect(onValidationError).toHaveBeenCalledWith([
          'Please select a JSON file',
        ]);
      });
      expect(screen.getByText('Please select a JSON file')).toBeInTheDocument();
      expect(onImport).not.toHaveBeenCalled();
    });

    it('does not process drop when disabled', async () => {
      const onImport = vi.fn();
      const { container } = render(
        <SnapshotImport onImport={onImport} disabled />,
      );

      const dropZone = container.querySelector('[class*="border-dashed"]');
      const file = createValidJsonFile();

      fireEvent.drop(dropZone!, { dataTransfer: { files: [file] } });

      await new Promise((resolve) => setTimeout(resolve, 50));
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

  it('rejects with "Failed to read file as text" when FileReader result is not a string', async () => {
    const OriginalFileReader = global.FileReader;
    class NonStringFileReader {
      result: ArrayBuffer | null = new ArrayBuffer(4);
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() {
        this.onload?.();
      }
    }
    global.FileReader = NonStringFileReader as any;

    try {
      const file = new File(['abc'], 'test.txt');
      await expect(readFileAsText(file)).rejects.toThrow(
        'Failed to read file as text',
      );
    } finally {
      global.FileReader = OriginalFileReader;
    }
  });

  it('rejects with "Failed to read file" when FileReader triggers onerror', async () => {
    const OriginalFileReader = global.FileReader;
    class ErrorFileReader {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() {
        this.onerror?.();
      }
    }
    global.FileReader = ErrorFileReader as any;

    try {
      const file = new File(['abc'], 'test.txt');
      await expect(readFileAsText(file)).rejects.toThrow('Failed to read file');
    } finally {
      global.FileReader = OriginalFileReader;
    }
  });
});

describe('useSnapshotImport hook', () => {
  it('initializes with idle state and resets properly', async () => {
    const { result } = renderHook(() => useSnapshotImport());

    expect(result.current.state).toEqual({
      status: 'idle',
      errors: [],
      filename: null,
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hasError).toBe(false);
    expect(result.current.isSuccess).toBe(false);

    // Import valid string
    act(() => {
      const res = result.current.importFromString(
        JSON.stringify(createValidSnapshot()),
        'manual.json',
      );
      expect(res.validation.valid).toBe(true);
    });

    expect(result.current.state).toEqual({
      status: 'success',
      errors: [],
      filename: 'manual.json',
    });
    expect(result.current.isSuccess).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hasError).toBe(false);

    // Reset
    act(() => {
      result.current.reset();
    });
    expect(result.current.state).toEqual({
      status: 'idle',
      errors: [],
      filename: null,
    });
  });

  it('handles importFromString failure and default filename null', () => {
    const { result } = renderHook(() => useSnapshotImport());

    act(() => {
      const res = result.current.importFromString('{ bad json }');
      expect(res.validation.valid).toBe(false);
    });

    expect(result.current.state.status).toBe('error');
    expect(result.current.state.filename).toBeNull();
    expect(result.current.state.errors.length).toBeGreaterThan(0);
    expect(result.current.hasError).toBe(true);
    expect(result.current.isSuccess).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  it('handles importFromFile success, validation failure, and read error', async () => {
    const { result } = renderHook(() => useSnapshotImport());

    // 1. Valid file
    const validFile = createValidJsonFile();
    await act(async () => {
      const res = await result.current.importFromFile(validFile);
      expect(res.validation.valid).toBe(true);
      expect(res.snapshot?.playlistId).toBe('PLtest123');
    });
    expect(result.current.state).toEqual({
      status: 'success',
      errors: [],
      filename: 'backup.json',
    });
    expect(result.current.isSuccess).toBe(true);

    // 2. Invalid file content
    const invalidFile = createInvalidJsonFile();
    await act(async () => {
      const res = await result.current.importFromFile(invalidFile);
      expect(res.validation.valid).toBe(false);
    });
    expect(result.current.state.status).toBe('error');
    expect(result.current.state.filename).toBe('invalid.json');
    expect(result.current.state.errors.length).toBeGreaterThan(0);
    expect(result.current.hasError).toBe(true);

    // 3. Exception thrown (Error instance)
    const spy = vi
      .spyOn(backupModule, 'safeImportSnapshot')
      .mockImplementationOnce(() => {
        throw new Error('custom read error');
      });
    await act(async () => {
      const res = await result.current.importFromFile(validFile);
      expect(res).toEqual({
        snapshot: null,
        validation: { valid: false, errors: ['custom read error'] },
      });
    });
    expect(result.current.state).toEqual({
      status: 'error',
      errors: ['custom read error'],
      filename: 'backup.json',
    });

    // 4. Exception thrown (non-Error)
    spy.mockImplementationOnce(() => {
      throw 'raw string failure';
    });
    await act(async () => {
      const res = await result.current.importFromFile(validFile);
      expect(res).toEqual({
        snapshot: null,
        validation: { valid: false, errors: ['Failed to read file'] },
      });
    });
    expect(result.current.state).toEqual({
      status: 'error',
      errors: ['Failed to read file'],
      filename: 'backup.json',
    });

    spy.mockRestore();
  });
});
