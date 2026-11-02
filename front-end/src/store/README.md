# Store

Zustand global state management for client-side application state.

## Structure

```
store/
└── useAppStore.ts          # Main application store
```

## `useAppStore.ts`

Central Zustand store managing all client-side application state.

### State Shape

```typescript
interface AppState {
  // Authentication
  user: User | null;
  isAuthenticated: boolean;

  // Playlist Selection
  playlists: Playlist[];
  selectedPlaylistId: string | null;

  // Videos
  videos: Video[];
  videosLoading: boolean;
  videosProgress: { current: number; total: number };

  // Analysis
  selectedTier: TierId;
  tierEstimates: TierEstimatesResponse | null;
  activePreviewSession: PreviewSession | null;
  tokenEstimate: TokenEstimate | null;
  categories: CategorySuggestion[];
  analysisProgress: { current: number; total: number };
  analysisLoading: boolean;

  // Execution
  executionStatus: 'idle' | 'running' | 'completed' | 'error';
  executionResult: ExecutionResult | null;
  executionState: ExecutionState | null;
  executionProgress: {
    current: number;
    total: number;
    currentOperation: string;
  };

  // Backup & Recovery
  currentSnapshot: PlaylistSnapshot | null;
  analysisCache: Map<string, AnalysisCache>;
  backupConfirmed: boolean;
}
```

### Actions

#### Auth Actions

| Action          | Purpose                                           |
| --------------- | ------------------------------------------------- |
| `setUser(user)` | Set authenticated user, updates `isAuthenticated` |
| `logout()`      | Clear user and authentication state               |

#### Playlist Actions

| Action                     | Purpose                               |
| -------------------------- | ------------------------------------- |
| `setPlaylists(playlists)`  | Set all user playlists                |
| `selectPlaylist(id)`       | Set selected playlist ID              |
| `clearPlaylistSelection()` | Clear selection and associated videos |

#### Video Actions

| Action                              | Purpose               |
| ----------------------------------- | --------------------- |
| `setVideos(videos)`                 | Set videos array      |
| `setVideosLoading(loading)`         | Set loading state     |
| `setVideosProgress(current, total)` | Update fetch progress |
| `clearVideos()`                     | Clear all video state |

#### Analysis Actions

| Action                                             | Purpose                                                    |
| -------------------------------------------------- | ---------------------------------------------------------- |
| `setSelectedTier(tier)`                            | Set selected LLM categorization tier (`fast` or `quality`) |
| `setTierEstimates(estimates)`                      | Set per-tier token & cost estimates                        |
| `setActivePreviewSession(session)`                 | Set currently active sorting preview session               |
| `loadPreviewSession(session)`                      | Load and hydrate a persisted sorting preview session       |
| `resumePreviewSession(session)`                    | Alias to resume a persisted sorting preview session        |
| `clearActivePreviewSession()`                      | Clear active preview session                               |
| `setTokenEstimate(estimate)`                       | Set token/cost estimate                                    |
| `setCategories(categories)`                        | Set AI-suggested categories                                |
| `updateCategory(id, updates)`                      | Update a single category                                   |
| `moveVideo(videoId, fromCategoryId, toCategoryId)` | Move video between categories                              |
| `removeVideoFromCategory(videoId, categoryId)`     | Remove video from category                                 |
| `mergeCategories(sourceId, targetId)`              | Merge two categories                                       |
| `splitCategory(categoryId, newName, videoIds)`     | Split category into two                                    |
| `renameCategory(categoryId, newName)`              | Rename a category                                          |
| `setAnalysisProgress(current, total)`              | Update analysis progress                                   |
| `setAnalysisLoading(loading)`                      | Set analysis loading state                                 |
| `clearAnalysis()`                                  | Clear all analysis state                                   |

#### Execution Actions

| Action                                            | Purpose                       |
| ------------------------------------------------- | ----------------------------- |
| `setExecutionStatus(status)`                      | Set execution status          |
| `setExecutionResult(result)`                      | Set execution result          |
| `setExecutionState(state)`                        | Set resumable execution state |
| `setExecutionProgress(current, total, operation)` | Update execution progress     |
| `clearExecution()`                                | Clear all execution state     |

#### Backup & Recovery Actions

| Action                                       | Purpose                       |
| -------------------------------------------- | ----------------------------- |
| `setSnapshot(snapshot)`                      | Set current playlist snapshot |
| `setCachedAnalysis(playlistId, cache)`       | Store analysis cache          |
| `getCachedAnalysis(playlistId, contentHash)` | Retrieve cached analysis      |
| `removeCachedAnalysis(playlistId)`           | Remove cached analysis        |
| `confirmBackup()`                            | Mark backup as confirmed      |
| `resetBackupConfirmation()`                  | Reset backup confirmation     |

#### Global Actions

| Action    | Purpose                           |
| --------- | --------------------------------- |
| `reset()` | Reset all state to initial values |

### Selector Hooks

Pre-built selector hooks for optimized re-renders:

```typescript
// Basic selectors
useUser(); // Get current user
useIsAuthenticated(); // Get auth status
usePlaylists(); // Get all playlists
useSelectedPlaylistId(); // Get selected playlist ID
useVideos(); // Get all videos
useCategories(); // Get all categories
useExecutionStatus(); // Get execution status
useSelectedTier(); // Get selected LLM tier
useTierEstimates(); // Get tier estimates
useActivePreviewSession(); // Get active sorting preview session
useCurrentSnapshot(); // Get current snapshot

// Derived selectors
useSelectedPlaylist(); // Get full selected playlist object
useVideoById(videoId); // Get video by ID
useCategoryById(categoryId); // Get category by ID
useVideosInCategory(categoryId); // Get videos in a category
useHasResumableExecution(); // Check if execution can be resumed
useHasCachedAnalysis(playlistId, contentHash); // Check for cached analysis
```

### Usage

```typescript
import { useAppStore, useUser, useCategories } from '@/store/useAppStore';

// Using selector hooks (recommended)
function MyComponent() {
  const user = useUser();
  const categories = useCategories();

  // ...
}

// Using store directly
function MyComponent() {
  const user = useAppStore((state) => state.user);
  const setUser = useAppStore((state) => state.setUser);

  const handleLogin = (userData) => {
    setUser(userData);
  };
}

// Category management
function CategoryEditor() {
  const { renameCategory, mergeCategories, splitCategory } = useAppStore();

  const handleRename = (id, newName) => renameCategory(id, newName);
  const handleMerge = (sourceId, targetId) =>
    mergeCategories(sourceId, targetId);
  const handleSplit = (id, newName, videoIds) =>
    splitCategory(id, newName, videoIds);
}
```

## Conventions

- Use selector hooks for optimized re-renders
- Keep server state (API responses) separate from client state
- Reset state on logout or major navigation changes
- Actions are synchronous; async operations happen in components/hooks
- Use `getCachedAnalysis` method for cache retrieval with hash validation
