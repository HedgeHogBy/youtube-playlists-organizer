// Unit tests for execution state management
// Requirements: 11.6 - Preserve operation state and provide resume capability

import {
  generateExecutionId,
  createExecutionState,
  saveExecutionState,
  getExecutionState,
  clearExecutionState,
  markOperationCompleted,
  updateExecutionStatus,
  canResumeExecution,
  getNextPendingOperation,
  getRemainingOperationsCount,
  getCompletedOperationsCount,
  getExecutionProgress,
  isValidExecutionState,
} from './execution.api';
import type { CategorySuggestion, ExecutionState } from '../types';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
  };
})();

// Setup global window and localStorage mock
beforeEach(() => {
  // Create a mock window object with localStorage
  const mockWindow = {
    localStorage: localStorageMock,
  };

  // Set up global window
  (global as unknown as { window: typeof mockWindow }).window = mockWindow;

  localStorageMock.clear();
  jest.clearAllMocks();
});

afterEach(() => {
  localStorageMock.clear();
  // Clean up global window
  delete (global as unknown as { window?: unknown }).window;
});

describe('generateExecutionId', () => {
  it('should generate unique IDs', () => {
    const id1 = generateExecutionId();
    const id2 = generateExecutionId();

    expect(id1).not.toBe(id2);
  });

  it('should generate IDs with exec- prefix', () => {
    const id = generateExecutionId();

    expect(id).toMatch(/^exec-\d+-[a-z0-9]+$/);
  });
});

describe('createExecutionState', () => {
  it('should create state with pending operations for categories without matching playlists', () => {
    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['vid1', 'vid2'],
        confidence: 0.9,
      },
    ];

    const state = createExecutionState(categories);

    expect(state.status).toBe('in_progress');
    expect(state.completedOperations).toHaveLength(0);
    expect(state.lastSuccessfulIndex).toBe(-1);

    // Should have 1 create_playlist + 2 add_video operations
    expect(state.pendingOperations).toHaveLength(3);
    expect(state.pendingOperations[0].type).toBe('create_playlist');
    expect(state.pendingOperations[1].type).toBe('add_video');
    expect(state.pendingOperations[2].type).toBe('add_video');
  });

  it('should skip create_playlist for categories with matching playlists', () => {
    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['vid1'],
        matchingPlaylistId: 'existing-playlist',
        confidence: 0.9,
      },
    ];

    const state = createExecutionState(categories);

    // Should only have add_video operation (no create_playlist)
    expect(state.pendingOperations).toHaveLength(1);
    expect(state.pendingOperations[0].type).toBe('add_video');
    expect(state.pendingOperations[0].playlistId).toBe('existing-playlist');
  });

  it('should include remove_video operations when source playlist items provided', () => {
    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['vid1'],
        confidence: 0.9,
      },
    ];
    const sourcePlaylistItemIds = ['item1', 'item2'];

    const state = createExecutionState(categories, sourcePlaylistItemIds);

    // Should have create_playlist + add_video + 2 remove_video
    expect(state.pendingOperations).toHaveLength(4);

    const removeOps = state.pendingOperations.filter(
      (op) => op.type === 'remove_video',
    );
    expect(removeOps).toHaveLength(2);
  });
});

describe('saveExecutionState and getExecutionState', () => {
  it('should save and retrieve execution state', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [{ type: 'create_playlist', categoryId: 'cat-1' }],
      lastSuccessfulIndex: -1,
    };

    saveExecutionState(state);
    const retrieved = getExecutionState();

    expect(retrieved).toEqual(state);
  });

  it('should return null when no state is stored', () => {
    const retrieved = getExecutionState();

    expect(retrieved).toBeNull();
  });

  it('should filter by executionId when provided', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    saveExecutionState(state);

    expect(getExecutionState('test-exec-1')).toEqual(state);
    expect(getExecutionState('different-id')).toBeNull();
  });
});

describe('clearExecutionState', () => {
  it('should clear stored execution state', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    saveExecutionState(state);
    clearExecutionState();

    expect(getExecutionState()).toBeNull();
  });

  it('should only clear if executionId matches when provided', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    saveExecutionState(state);
    clearExecutionState('different-id');

    // Should not be cleared
    expect(getExecutionState()).toEqual(state);

    clearExecutionState('test-exec-1');
    expect(getExecutionState()).toBeNull();
  });
});

describe('markOperationCompleted', () => {
  it('should move operation from pending to completed', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist', categoryId: 'cat-1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
      ],
      lastSuccessfulIndex: -1,
    };

    const newState = markOperationCompleted(state, 0, 'new-playlist-id');

    expect(newState.completedOperations).toHaveLength(1);
    expect(newState.completedOperations[0].type).toBe('create_playlist');
    expect(newState.completedOperations[0].playlistId).toBe('new-playlist-id');
    expect(newState.pendingOperations).toHaveLength(1);
    expect(newState.lastSuccessfulIndex).toBe(0);
  });

  it('should update subsequent add_video operations with new playlist ID', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist', categoryId: 'cat-1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid2' },
        { type: 'add_video', categoryId: 'cat-2', videoId: 'vid3' }, // Different category
      ],
      lastSuccessfulIndex: -1,
    };

    const newState = markOperationCompleted(state, 0, 'new-playlist-id');

    // add_video operations for cat-1 should have playlistId set
    expect(newState.pendingOperations[0].playlistId).toBe('new-playlist-id');
    expect(newState.pendingOperations[1].playlistId).toBe('new-playlist-id');
    // add_video for cat-2 should not be affected
    expect(newState.pendingOperations[2].playlistId).toBeUndefined();
  });

  it('should return unchanged state for invalid index', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [{ type: 'create_playlist', categoryId: 'cat-1' }],
      lastSuccessfulIndex: -1,
    };

    const newState = markOperationCompleted(state, 5);

    expect(newState).toEqual(state);
  });
});

describe('updateExecutionStatus', () => {
  it('should update status', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const newState = updateExecutionStatus(state, 'completed');

    expect(newState.status).toBe('completed');
  });
});

describe('canResumeExecution', () => {
  it('should return true for paused state with pending operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'paused',
      completedOperations: [],
      pendingOperations: [{ type: 'create_playlist', categoryId: 'cat-1' }],
      lastSuccessfulIndex: -1,
    };

    expect(canResumeExecution(state)).toBe(true);
  });

  it('should return true for in_progress state with pending operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [{ type: 'create_playlist', categoryId: 'cat-1' }],
      lastSuccessfulIndex: -1,
    };

    expect(canResumeExecution(state)).toBe(true);
  });

  it('should return false for completed state', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    expect(canResumeExecution(state)).toBe(false);
  });

  it('should return false for null state', () => {
    expect(canResumeExecution(null)).toBe(false);
  });

  it('should return false when no pending operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'paused',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    expect(canResumeExecution(state)).toBe(false);
  });
});

describe('getNextPendingOperation', () => {
  it('should return first pending operation', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist', categoryId: 'cat-1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
      ],
      lastSuccessfulIndex: -1,
    };

    const next = getNextPendingOperation(state);

    expect(next?.type).toBe('create_playlist');
  });

  it('should return null when no pending operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    expect(getNextPendingOperation(state)).toBeNull();
  });
});

describe('getRemainingOperationsCount', () => {
  it('should return count of pending operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist', categoryId: 'cat-1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
      ],
      lastSuccessfulIndex: -1,
    };

    expect(getRemainingOperationsCount(state)).toBe(2);
  });
});

describe('getCompletedOperationsCount', () => {
  it('should return count of completed operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'pl-1',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    expect(getCompletedOperationsCount(state)).toBe(1);
  });
});

describe('getExecutionProgress', () => {
  it('should calculate progress percentage', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'pl-1',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid2' },
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid3' },
      ],
      lastSuccessfulIndex: 0,
    };

    expect(getExecutionProgress(state)).toBe(25); // 1 of 4 = 25%
  });

  it('should return 100 for empty state', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    expect(getExecutionProgress(state)).toBe(100);
  });
});

describe('isValidExecutionState', () => {
  it('should return true for valid state', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'pl-1',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [
        { type: 'add_video', categoryId: 'cat-1', videoId: 'vid1' },
      ],
      lastSuccessfulIndex: 0,
    };

    expect(isValidExecutionState(state)).toBe(true);
  });

  it('should return false for null', () => {
    expect(isValidExecutionState(null)).toBe(false);
  });

  it('should return false for missing executionId', () => {
    const state = {
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    expect(isValidExecutionState(state)).toBe(false);
  });

  it('should return false for invalid status', () => {
    const state = {
      executionId: 'test-exec-1',
      status: 'invalid_status',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    expect(isValidExecutionState(state)).toBe(false);
  });

  it('should return false for invalid completed operation', () => {
    const state = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [
        {
          type: 'invalid_type',
          playlistId: 'pl-1',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    expect(isValidExecutionState(state)).toBe(false);
  });

  it('should return false for invalid pending operation', () => {
    const state = {
      executionId: 'test-exec-1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [{ type: 'invalid_type' }],
      lastSuccessfulIndex: 0,
    };

    expect(isValidExecutionState(state)).toBe(false);
  });
});
