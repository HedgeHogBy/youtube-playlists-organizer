// Unit tests for execution state management
// Requirements: 11.6 - Preserve operation state and provide resume capability

import {
  generateExecutionId,
  createExecutionState,
  createRetryExecutionState,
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
  resumeExecution,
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
  const mockWindow = {
    localStorage: localStorageMock,
  };

  (global as unknown as { window: typeof mockWindow }).window = mockWindow;

  localStorageMock.clear();
  jest.clearAllMocks();
});

afterEach(() => {
  localStorageMock.clear();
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

    expect(id).toMatch(/^exec-\d+-[a-z0-9-]+$/);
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
    expect(state.executionId).toMatch(/^exec-\d+-[0-9a-f-]+$/);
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

    expect(state.pendingOperations).toHaveLength(1);
    expect(state.pendingOperations[0].type).toBe('add_video');
    expect(state.pendingOperations[0].playlistId).toBe('existing-playlist');
  });

  it('should include remove_video operations when source playlist items provided, and skip when empty', () => {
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

    expect(state.pendingOperations).toHaveLength(4);

    const removeOps = state.pendingOperations.filter(
      (op) => op.type === 'remove_video',
    );
    expect(removeOps).toHaveLength(2);

    const stateEmptyItems = createExecutionState(categories, []);
    expect(
      stateEmptyItems.pendingOperations.some(
        (op) => op.type === 'remove_video',
      ),
    ).toBe(false);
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
        { type: 'add_video', categoryId: 'cat-2', videoId: 'vid3' },
      ],
      lastSuccessfulIndex: -1,
    };

    const newState = markOperationCompleted(state, 0, 'new-playlist-id');

    expect(newState.pendingOperations[0].playlistId).toBe('new-playlist-id');
    expect(newState.pendingOperations[1].playlistId).toBe('new-playlist-id');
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
  const baseState: ExecutionState = {
    executionId: 'test-exec-status',
    status: 'in_progress',
    completedOperations: [
      {
        type: 'create_playlist',
        playlistId: 'pl-1',
        timestamp: '2023-01-01T00:00:00.000Z',
      },
    ],
    pendingOperations: [
      { type: 'add_video', categoryId: 'cat-1', videoId: 'vid-1' },
    ],
    lastSuccessfulIndex: 0,
  };

  it('should update status to completed', () => {
    const newState = updateExecutionStatus(baseState, 'completed');
    expect(newState.status).toBe('completed');
  });

  it('should update status to paused', () => {
    const newState = updateExecutionStatus(baseState, 'paused');
    expect(newState.status).toBe('paused');
  });

  it('should update status to failed', () => {
    const newState = updateExecutionStatus(baseState, 'failed');
    expect(newState.status).toBe('failed');
  });

  it('should update status to in_progress from another status', () => {
    const pausedState: ExecutionState = { ...baseState, status: 'paused' };
    const newState = updateExecutionStatus(pausedState, 'in_progress');
    expect(newState.status).toBe('in_progress');
  });

  it('should preserve all other state properties when updating status', () => {
    const newState = updateExecutionStatus(baseState, 'completed');

    expect(newState.status).toBe('completed');
    expect(newState.executionId).toBe(baseState.executionId);
    expect(newState.completedOperations).toEqual(baseState.completedOperations);
    expect(newState.pendingOperations).toEqual(baseState.pendingOperations);
    expect(newState.lastSuccessfulIndex).toBe(baseState.lastSuccessfulIndex);
    expect(newState).not.toBe(baseState);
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

    expect(getExecutionProgress(state)).toBe(25);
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

describe('createRetryExecutionState', () => {
  it('should map backend failed create_playlist back to pending create_playlist', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-1',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const failedOps = [
      {
        operation: 'create_playlist',
        error: 'Failed to create playlist',
        retryable: true,
      },
    ];

    const categories: CategorySuggestion[] = [
      { id: 'cat-1', name: 'Music', videoIds: ['vid1'], confidence: 0.9 },
    ];

    const retryState = createRetryExecutionState(state, failedOps, categories);

    expect(retryState.status).toBe('in_progress');
    expect(retryState.executionId).toBe('test-exec-retry-1');
    expect(retryState.pendingOperations).toHaveLength(1);
    expect(retryState.pendingOperations[0]).toEqual({
      type: 'create_playlist',
      categoryId: 'cat-1',
    });
  });

  it('should map backend failed add_video back to pending add_video and retrieve playlistId', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-2',
      status: 'completed',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'playlist-music',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    const failedOps = [
      { operation: 'add_video: vid1', error: 'Rate limit', retryable: true },
    ];

    const categories: CategorySuggestion[] = [
      { id: 'cat-1', name: 'Music', videoIds: ['vid1'], confidence: 0.9 },
    ];

    const retryState = createRetryExecutionState(state, failedOps, categories);

    expect(retryState.pendingOperations).toHaveLength(1);
    expect(retryState.pendingOperations[0]).toEqual({
      type: 'add_video',
      categoryId: 'cat-1',
      playlistId: 'playlist-music',
      videoId: 'vid1',
    });
  });

  it('should map backend failed remove_video back to pending remove_video', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-3',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const failedOps = [
      {
        operation: 'remove_video: item-123',
        error: 'Not found',
        retryable: true,
      },
    ];

    const retryState = createRetryExecutionState(state, failedOps);

    expect(retryState.pendingOperations).toHaveLength(1);
    expect(retryState.pendingOperations[0]).toEqual({
      type: 'remove_video',
      videoId: 'item-123',
    });
  });

  it('should parse frontend failed operations correctly', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-4',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const failedOps = [
      {
        operation: 'Create/populate playlist: Music',
        error: 'Failed',
        retryable: true,
      },
      {
        operation: 'Add video vid1 to Music',
        error: 'Failed',
        retryable: true,
      },
      {
        operation: 'Remove video from source playlist',
        error: 'Failed',
        retryable: true,
      },
    ];

    const categories: CategorySuggestion[] = [
      { id: 'cat-1', name: 'Music', videoIds: ['vid1'], confidence: 0.9 },
    ];

    const retryState = createRetryExecutionState(state, failedOps, categories);

    expect(retryState.pendingOperations).toEqual([
      { type: 'create_playlist', categoryId: 'cat-1' },
      {
        type: 'add_video',
        categoryId: 'cat-1',
        playlistId: undefined,
        videoId: 'vid1',
      },
      { type: 'remove_video', videoId: undefined },
    ]);
  });

  it('should match category names case-insensitively and keep full names containing " to "', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-6',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const categories: CategorySuggestion[] = [
      { id: 'cat-a', name: 'Music', videoIds: ['v1'], confidence: 0.9 },
      {
        id: 'cat-b',
        name: 'Back to Basics',
        videoIds: ['v2'],
        confidence: 0.9,
      },
    ];

    const retryState = createRetryExecutionState(
      state,
      [
        {
          operation: 'Create/populate playlist: mUsIc',
          error: 'x',
          retryable: true,
        },
        {
          operation: 'Create/populate playlist: Back to Basics',
          error: 'x',
          retryable: true,
        },
        {
          operation: 'Add video v2 to Back to Basics',
          error: 'x',
          retryable: true,
        },
        {
          operation: 'Remove videos from source playlist',
          error: 'x',
          retryable: true,
        },
      ],
      categories,
    );

    expect(
      retryState.pendingOperations.map((o) => [
        o.type,
        o.categoryId,
        o.videoId,
      ]),
    ).toEqual([
      ['create_playlist', 'cat-a', undefined],
      ['create_playlist', 'cat-b', undefined],
      ['add_video', 'cat-b', 'v2'],
      ['remove_video', undefined, undefined],
    ]);
  });

  it('should skip unrecognized operation strings', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-7',
      status: 'completed',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    const retryState = createRetryExecutionState(state, [
      { operation: 'something unknown', error: 'x', retryable: true },
      { operation: 'Add video without target', error: 'x', retryable: true },
    ]);

    expect(retryState.pendingOperations).toEqual([]);
  });

  it('should resolve playlistId from a completed add_video of the same category', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-8',
      status: 'completed',
      completedOperations: [
        {
          type: 'add_video',
          playlistId: 'pl-from-add',
          videoId: 'other',
          timestamp: new Date().toISOString(),
        },
        {
          type: 'add_video',
          playlistId: 'pl-wrong',
          videoId: 'unrelated',
          timestamp: new Date().toISOString(),
        },
        {
          type: 'create_playlist',
          playlistId: 'pl-from-create',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 2,
    };

    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['vid1', 'other'],
        confidence: 0.9,
      },
    ];

    const retryState = createRetryExecutionState(
      state,
      [{ operation: 'add_video: vid1', error: 'x', retryable: true }],
      categories,
    );

    expect(retryState.pendingOperations).toEqual([
      {
        type: 'add_video',
        categoryId: 'cat-1',
        playlistId: 'pl-from-add',
        videoId: 'vid1',
      },
    ]);
  });

  it('should prefer category matchingPlaylistId over completed operations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-9',
      status: 'completed',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'pl-created',
          timestamp: new Date().toISOString(),
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    const retryState = createRetryExecutionState(
      state,
      [{ operation: 'add_video: vid1', error: 'x', retryable: true }],
      [
        {
          id: 'cat-1',
          name: 'Music',
          videoIds: ['vid1'],
          confidence: 0.9,
          matchingPlaylistId: 'pl-existing',
        },
      ],
    );

    expect(retryState.pendingOperations[0].playlistId).toBe('pl-existing');
  });

  it('should find matching operation directly if still in pendingOperations', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-5',
      status: 'paused',
      completedOperations: [],
      pendingOperations: [
        {
          type: 'add_video',
          categoryId: 'cat-1',
          playlistId: 'pl-1',
          videoId: 'vid1',
        },
      ],
      lastSuccessfulIndex: -1,
    };

    const failedOps = [
      { operation: 'add_video: vid1', error: 'Failed', retryable: true },
    ];

    const retryState = createRetryExecutionState(state, failedOps);

    expect(retryState.pendingOperations).toHaveLength(1);
    expect(retryState.pendingOperations[0]).toEqual({
      type: 'add_video',
      categoryId: 'cat-1',
      playlistId: 'pl-1',
      videoId: 'vid1',
    });
  });

  it('should handle fallback create_playlist category matching when categoryName is omitted and some categories already have completed playlists', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-10',
      status: 'completed',
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'pl-cat1',
          timestamp: '2024-01-01T00:00:00Z',
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };

    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['v1'],
        confidence: 0.9,
        matchingPlaylistId: 'pl-cat1',
      },
      { id: 'cat-2', name: 'Gaming', videoIds: ['v2'], confidence: 0.8 },
    ];

    const retryState = createRetryExecutionState(
      state,
      [{ operation: 'create_playlist', error: 'err', retryable: true }],
      categories,
    );

    expect(retryState.pendingOperations).toEqual([
      { type: 'create_playlist', categoryId: 'cat-2' },
    ]);
  });

  it('should not match completed add_video without playlistId or videoId when resolving playlistId in createRetryExecutionState', () => {
    const state: ExecutionState = {
      executionId: 'test-exec-retry-11',
      status: 'completed',
      completedOperations: [
        {
          type: 'add_video',
          playlistId: '',
          videoId: 'vid2',
          timestamp: '2024-01-01T00:00:00Z',
        },
        {
          type: 'add_video',
          playlistId: 'pl-no-vid',
          videoId: undefined,
          timestamp: '2024-01-01T00:00:00Z',
        },
        {
          type: 'create_playlist',
          playlistId: 'pl-fallback-create',
          timestamp: '2024-01-01T00:00:00Z',
        },
      ],
      pendingOperations: [],
      lastSuccessfulIndex: 2,
    };

    const categories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Music',
        videoIds: ['vid1', 'vid2'],
        confidence: 0.9,
      },
    ];

    const retryState = createRetryExecutionState(
      state,
      [{ operation: 'add_video: vid1', error: 'err', retryable: true }],
      categories,
    );

    expect(retryState.pendingOperations[0].playlistId).toBe(
      'pl-fallback-create',
    );
  });
});

describe('Defensive Validation, Storage Edge Cases, and resumeExecution', () => {
  it('should reject malformed objects and fields in isValidExecutionState', () => {
    expect(isValidExecutionState(undefined)).toBe(false);
    expect(isValidExecutionState('string')).toBe(false);
    expect(isValidExecutionState({ executionId: '' })).toBe(false);
    expect(
      isValidExecutionState({
        executionId: 'e1',
        status: 'in_progress',
        completedOperations: 'not-array',
        pendingOperations: [],
        lastSuccessfulIndex: 0,
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        executionId: 'e1',
        status: 'in_progress',
        completedOperations: [],
        pendingOperations: 'not-array',
        lastSuccessfulIndex: 0,
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        executionId: 'e1',
        status: 'in_progress',
        completedOperations: [],
        pendingOperations: [],
        lastSuccessfulIndex: 'not-number',
      }),
    ).toBe(false);

    const baseValid = {
      executionId: 'e1',
      status: 'in_progress' as const,
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: 0,
    };
    expect(
      isValidExecutionState({ ...baseValid, completedOperations: [null] }),
    ).toBe(false);
    expect(
      isValidExecutionState({ ...baseValid, completedOperations: ['str'] }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        completedOperations: [
          { type: 'add_video', playlistId: 123, timestamp: 't' },
        ],
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        completedOperations: [
          { type: 'add_video', playlistId: 'p', timestamp: 123 },
        ],
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        completedOperations: [
          { type: 'add_video', playlistId: 'p', timestamp: 't', videoId: 123 },
        ],
      }),
    ).toBe(false);

    expect(
      isValidExecutionState({ ...baseValid, pendingOperations: [null] }),
    ).toBe(false);
    expect(
      isValidExecutionState({ ...baseValid, pendingOperations: ['str'] }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        pendingOperations: [{ type: 'add_video', categoryId: 123 }],
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        pendingOperations: [{ type: 'add_video', playlistId: 123 }],
      }),
    ).toBe(false);
    expect(
      isValidExecutionState({
        ...baseValid,
        pendingOperations: [{ type: 'add_video', videoId: 123 }],
      }),
    ).toBe(false);
  });

  it('should handle negative index in markOperationCompleted and preserve existing playlistId on add_video', () => {
    const state: ExecutionState = {
      executionId: 'e1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [
        { type: 'create_playlist', categoryId: 'cat-1' },
        {
          type: 'add_video',
          categoryId: 'cat-1',
          playlistId: 'already-set',
          videoId: 'v1',
        },
      ],
      lastSuccessfulIndex: -1,
    };

    expect(markOperationCompleted(state, -1)).toBe(state);
    expect(markOperationCompleted(state, 2)).toBe(state);

    const updated = markOperationCompleted(state, 0, 'new-pl');
    expect(updated.pendingOperations[0].playlistId).toBe('already-set');
  });

  it('should handle missing window/localStorage and JSON/storage errors gracefully', () => {
    const state: ExecutionState = {
      executionId: 'e1',
      status: 'in_progress',
      completedOperations: [],
      pendingOperations: [],
      lastSuccessfulIndex: -1,
    };

    delete (global as unknown as { window?: unknown }).window;
    expect(() => saveExecutionState(state)).not.toThrow();
    expect(getExecutionState()).toBeNull();
    expect(() => clearExecutionState()).not.toThrow();

    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    (global as unknown as { window: unknown }).window = {
      localStorage: {
        setItem: () => {
          throw new Error('quota');
        },
        getItem: () => '{invalid json',
        removeItem: () => {
          throw new Error('remove err');
        },
      },
    };

    saveExecutionState(state);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to save execution state:',
      expect.any(Error),
    );

    expect(getExecutionState()).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to retrieve execution state:',
      expect.any(Error),
    );

    clearExecutionState();
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to clear execution state:',
      expect.any(Error),
    );

    errorSpy.mockRestore();
  });

  describe('resumeExecution', () => {
    const mockFetch = jest.fn();
    const originalFetch = global.fetch;

    beforeEach(() => {
      global.fetch = mockFetch;
      mockFetch.mockReset();
    });

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('should execute all pending operations, report progress, clear storage on full success, and return accurate summary', async () => {
      const categories: CategorySuggestion[] = [
        { id: 'cat-1', name: 'Music', videoIds: ['v1', 'v2'], confidence: 0.9 },
        {
          id: 'cat-2',
          name: 'Existing Cat',
          videoIds: ['v3'],
          confidence: 0.8,
          matchingPlaylistId: 'pl-existing',
        },
      ];

      const initialState = createExecutionState(categories, ['item-rem-1']);
      saveExecutionState(initialState);

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            id: 'pl-created-1',
            snippet: { title: 'Music' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pi-1' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pi-2' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pi-3' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: async () => ({}),
        });

      const onProgress = jest.fn();
      const res = await resumeExecution(initialState, 'token', categories, {
        onProgress,
      });

      expect(res.success).toBe(true);
      expect(res.state.status).toBe('completed');
      expect(res.state.pendingOperations).toHaveLength(0);
      expect(res.state.completedOperations).toHaveLength(5);
      expect(res.result.removedFromSource).toBe(1);
      expect(res.result.failedOperations).toHaveLength(0);
      expect(res.result.createdPlaylists).toEqual([
        {
          categoryName: 'Music',
          playlistId: 'pl-created-1',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-created-1',
          videosAdded: 2,
        },
      ]);
      expect(onProgress).toHaveBeenCalledTimes(5);
      expect(onProgress).toHaveBeenNthCalledWith(
        1,
        0,
        5,
        expect.objectContaining({ type: 'create_playlist' }),
      );
      expect(getExecutionState(initialState.executionId)).toBeNull();
    });

    it('should reconstruct playlistMap from previously completed create_playlist operations and handle partial failures without clearing storage', async () => {
      const categories: CategorySuggestion[] = [
        { id: 'cat-1', name: 'Music', videoIds: ['v1', 'v2'], confidence: 0.9 },
        { id: 'cat-2', name: 'Tech', videoIds: ['v3'], confidence: 0.9 },
      ];

      const state: ExecutionState = {
        executionId: 'exec-partial-1',
        status: 'paused',
        completedOperations: [
          {
            type: 'create_playlist',
            playlistId: 'pl-music',
            timestamp: '2024-01-01T00:00:00Z',
          },
          {
            type: 'add_video',
            playlistId: 'pl-music',
            videoId: 'v1',
            timestamp: '2024-01-01T00:00:00Z',
          },
          {
            type: 'create_playlist',
            playlistId: 'pl-tech',
            timestamp: '2024-01-01T00:00:00Z',
          },
        ],
        pendingOperations: [
          {
            type: 'add_video',
            categoryId: 'cat-2',
            playlistId: 'pl-tech',
            videoId: 'v3',
          },
          { type: 'add_video', categoryId: 'cat-1', videoId: 'v2' },
          { type: 'create_playlist', categoryId: 'non-existent-cat' },
          {
            type: 'add_video',
            categoryId: 'non-existent-cat',
            videoId: 'v-no-pl',
          },
          {
            type: 'add_video',
            categoryId: 'cat-1',
            playlistId: 'pl-music',
            videoId: '',
          },
          { type: 'remove_video', videoId: '' },
        ],
        lastSuccessfulIndex: 2,
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pi-3' }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          headers: new Headers(),
          json: async () => ({
            error: { code: 404, message: 'Video not found' },
          }),
        });

      const onOperationError = jest.fn();
      const res = await resumeExecution(state, 'token', categories, {
        onOperationError,
      });

      expect(res.success).toBe(false);
      expect(res.state.status).toBe('completed');
      expect(res.result.failedOperations).toHaveLength(5);
      expect(res.result.failedOperations[0]).toEqual({
        operation: 'add_video: v2',
        error: expect.any(String),
        retryable: false,
      });
      expect(res.result.failedOperations[1]).toEqual({
        operation: 'create_playlist',
        error: 'Failed to find category for playlist creation.',
        retryable: false,
      });
      expect(res.result.failedOperations[2]).toEqual({
        operation: 'add_video: v-no-pl',
        error: 'Failed to find playlist for video addition.',
        retryable: false,
      });
      expect(res.result.failedOperations[3]).toEqual({
        operation: 'add_video',
        error: 'Failed to add video - no video ID provided.',
        retryable: false,
      });
      expect(res.result.failedOperations[4]).toEqual({
        operation: 'remove_video',
        error: 'Failed to remove video - no playlist item ID provided.',
        retryable: false,
      });
      expect(onOperationError).toHaveBeenCalledTimes(5);
      expect(res.result.createdPlaylists).toEqual([
        {
          categoryName: 'Music',
          playlistId: 'pl-music',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-music',
          videosAdded: 1,
        },
        {
          categoryName: 'Tech',
          playlistId: 'pl-tech',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-tech',
          videosAdded: 1,
        },
      ]);
      expect(getExecutionState('exec-partial-1')).not.toBeNull();
    });

    it('should pause and stop on first error when stopOnError is true, and use matchingPlaylistId if present on create_playlist', async () => {
      const categories: CategorySuggestion[] = [
        {
          id: 'cat-match',
          name: 'Matched',
          videoIds: ['v1'],
          confidence: 0.9,
          matchingPlaylistId: 'pl-already-matched',
        },
      ];

      const state: ExecutionState = {
        executionId: 'exec-stop-1',
        status: 'in_progress',
        completedOperations: [],
        pendingOperations: [
          { type: 'create_playlist', categoryId: 'cat-match' },
          { type: 'add_video', categoryId: 'cat-match', videoId: '' },
          { type: 'remove_video', videoId: 'item-1' },
        ],
        lastSuccessfulIndex: -1,
      };

      const res = await resumeExecution(state, 'token', categories, {
        stopOnError: true,
      });

      expect(res.success).toBe(false);
      expect(res.state.status).toBe('paused');
      expect(mockFetch).not.toHaveBeenCalled();
      expect(res.state.completedOperations).toHaveLength(1);
      expect(res.state.completedOperations[0].playlistId).toBe(
        'pl-already-matched',
      );
      expect(res.state.pendingOperations).toHaveLength(2);
      expect(getExecutionState('exec-stop-1')?.status).toBe('paused');
    });

    it('should cover storage key, markOperationCompleted edge cases, createRetryExecutionState multi-pending/regex anchors, and resumeExecution non-Error throws and token refresh', async () => {
      const dummyState: ExecutionState = {
        executionId: 'key-check',
        status: 'paused',
        completedOperations: [
          {
            type: 'remove_video',
            playlistId: '',
            videoId: 'v-done',
            timestamp: '2024-01-01',
          },
        ],
        pendingOperations: [
          { type: 'remove_video', videoId: 'item-1' },
          { type: 'add_video', categoryId: 'cat-1', videoId: 'v1' },
        ],
        lastSuccessfulIndex: 0,
      };
      saveExecutionState(dummyState);
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'youtube-organizer-execution-state',
        JSON.stringify(dummyState),
      );

      const afterRemove = markOperationCompleted(dummyState, 0);
      expect(afterRemove.completedOperations[1].playlistId).toBe('');
      expect(afterRemove.pendingOperations[0].playlistId).toBeUndefined();

      const stateNoCatId: ExecutionState = {
        executionId: 'no-cat',
        status: 'in_progress',
        completedOperations: [],
        pendingOperations: [
          { type: 'create_playlist' },
          { type: 'add_video', videoId: 'v1' },
          { type: 'remove_video', videoId: 'r1' },
        ],
        lastSuccessfulIndex: -1,
      };
      const afterCreateNoCat = markOperationCompleted(
        stateNoCatId,
        0,
        'pl-123',
      );
      expect(afterCreateNoCat.pendingOperations[0].playlistId).toBeUndefined();
      expect(afterCreateNoCat.pendingOperations[1].playlistId).toBeUndefined();

      expect(
        canResumeExecution({
          ...dummyState,
          status: 'failed',
        }),
      ).toBe(false);

      const multiPendingState: ExecutionState = {
        executionId: 'multi-pending',
        status: 'paused',
        completedOperations: [...dummyState.completedOperations],
        pendingOperations: [
          { type: 'remove_video', videoId: 'vid-target' },
          {
            type: 'add_video',
            categoryId: 'cat-wrong',
            playlistId: 'pl-wrong',
            videoId: 'vid-other',
          },
          {
            type: 'add_video',
            categoryId: 'cat-right',
            playlistId: 'pl-right',
            videoId: 'vid-target',
          },
          { type: 'create_playlist', categoryId: 'cat-pending-create' },
        ],
        lastSuccessfulIndex: 0,
      };

      const retryMulti = createRetryExecutionState(multiPendingState, [
        { operation: 'add_video: vid-target', error: 'err', retryable: true },
        { operation: 'create_playlist', error: 'err', retryable: true },
      ]);
      expect(retryMulti.completedOperations).toEqual(
        dummyState.completedOperations,
      );
      expect(retryMulti.pendingOperations).toEqual([
        {
          type: 'add_video',
          categoryId: 'cat-right',
          playlistId: 'pl-right',
          videoId: 'vid-target',
        },
        { type: 'create_playlist', categoryId: 'cat-pending-create' },
      ]);

      const anchorState: ExecutionState = {
        executionId: 'anchor-check',
        status: 'completed',
        completedOperations: [
          {
            type: 'add_video',
            playlistId: 'pl-cat1',
            videoId: 'v-done',
            timestamp: '2024-01-01',
          },
          {
            type: 'remove_video',
            playlistId: 'pl-rem',
            videoId: 'v1',
            timestamp: '2024-01-01',
          },
        ],
        pendingOperations: [],
        lastSuccessfulIndex: 1,
      };
      const anchorCats: CategorySuggestion[] = [
        {
          id: 'cat-1',
          name: 'Cat1',
          videoIds: ['v1'],
          confidence: 0.9,
          matchingPlaylistId: 'pl-cat1',
        },
      ];
      const retryAnchor = createRetryExecutionState(
        anchorState,
        [
          {
            operation: 'PREFIX Add video v1 to Cat1',
            error: 'err',
            retryable: true,
          },
          {
            operation: 'Add video v1 to Cat1\nSUFFIX',
            error: 'err',
            retryable: true,
          },
          { operation: 'create_playlist', error: 'err', retryable: true },
        ],
        anchorCats,
      );
      expect(retryAnchor.pendingOperations).toEqual([
        {
          type: 'add_video',
          categoryId: undefined,
          playlistId: undefined,
          videoId: undefined,
        },
        { type: 'create_playlist', categoryId: 'cat-1' },
      ]);

      const throwingOpError = {
        type: 'create_playlist' as const,
        get categoryId(): string {
          throw new Error('plain error message');
        },
      };
      const throwingOpString = {
        type: 'create_playlist' as const,
        get categoryId(): string {
          throw 'plain string error';
        },
      };
      const resumeState: ExecutionState = {
        executionId: 'exec-edge',
        status: 'paused',
        completedOperations: [
          { type: 'create_playlist', playlistId: '', timestamp: '2024-01-01' },
          {
            type: 'add_video',
            playlistId: '',
            videoId: 'v0',
            timestamp: '2024-01-01',
          },
          {
            type: 'create_playlist',
            playlistId: 'pl-orphan',
            timestamp: '2024-01-01',
          },
        ],
        pendingOperations: [
          { type: 'create_playlist', categoryId: 'cat-1' },
          { type: 'add_video', categoryId: 'cat-1', videoId: 'v1' },
          throwingOpError,
          throwingOpString,
        ],
        lastSuccessfulIndex: 2,
      };
      const onTokenRefresh = jest.fn();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pl-new', snippet: { title: 'Cat1' } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'pi-1' }),
        });

      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const capturedErrors: unknown[] = [];
      const edgeRes = await resumeExecution(
        resumeState,
        'token',
        [{ id: 'cat-1', name: 'Cat1', videoIds: ['v1'], confidence: 0.9 }],
        {
          onTokenRefresh,
          onOperationError: (_op, err) => capturedErrors.push(err),
        },
      );
      consoleErrorSpy.mockRestore();

      expect(edgeRes.success).toBe(false);
      expect(edgeRes.result.failedOperations).toHaveLength(2);
      expect(edgeRes.result.failedOperations[0]).toEqual({
        operation: 'create_playlist',
        error: 'An unexpected error occurred.',
        retryable: true,
      });
      expect(capturedErrors[0]).toEqual({
        code: 'NETWORK_ERROR',
        message: 'plain error message',
        userMessage: 'An unexpected error occurred.',
        retryable: true,
      });
      expect(capturedErrors[1]).toEqual({
        code: 'NETWORK_ERROR',
        message: 'Unknown error',
        userMessage: 'An unexpected error occurred.',
        retryable: true,
      });
      expect(edgeRes.result.createdPlaylists).toEqual([
        {
          categoryName: 'Cat1',
          playlistId: 'pl-new',
          playlistUrl: 'https://www.youtube.com/playlist?list=pl-new',
          videosAdded: 1,
        },
      ]);
    });
  });
});
