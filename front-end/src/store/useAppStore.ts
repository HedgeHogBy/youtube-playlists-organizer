// Zustand store for application state
// Requirements: 9.4, 11.1, 11.4, 11.6

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type {
  User,
  Playlist,
  Video,
  CategorySuggestion,
  TokenEstimate,
  ExecutionResult,
  ExecutionState,
  PlaylistSnapshot,
  AnalysisCache,
  TierId,
  TierEstimatesResponse,
  PreviewSession,
} from '@/lib/types';

// ============================================================================
// State Interface
// ============================================================================

export interface AppState {
  // Auth State
  user: User | null;
  isAuthenticated: boolean;

  // Playlist Selection State
  playlists: Playlist[];
  selectedPlaylistId: string | null;

  // Videos State
  videos: Video[];
  videosLoading: boolean;
  videosProgress: { current: number; total: number };

  // Analysis State
  selectedTier: TierId;
  tierEstimates: TierEstimatesResponse | null;
  activePreviewSession: PreviewSession | null;
  tokenEstimate: TokenEstimate | null;
  categories: CategorySuggestion[];
  analysisProgress: { current: number; total: number };
  analysisLoading: boolean;

  // Execution State
  executionStatus: 'idle' | 'running' | 'completed' | 'error';
  executionResult: ExecutionResult | null;
  executionState: ExecutionState | null;
  executionProgress: {
    current: number;
    total: number;
    currentOperation: string;
  };

  // Backup & Recovery State
  currentSnapshot: PlaylistSnapshot | null;
  analysisCache: Map<string, AnalysisCache>;
  backupConfirmed: boolean;

  // Auth Actions
  setUser: (user: User | null) => void;
  logout: () => void;

  // Playlist Actions
  setPlaylists: (playlists: Playlist[]) => void;
  selectPlaylist: (id: string | null) => void;
  clearPlaylistSelection: () => void;

  // Video Actions
  setVideos: (videos: Video[]) => void;
  setVideosLoading: (loading: boolean) => void;
  setVideosProgress: (current: number, total: number) => void;
  clearVideos: () => void;

  // Analysis Actions
  setSelectedTier: (tier: TierId) => void;
  setTierEstimates: (estimates: TierEstimatesResponse | null) => void;
  setActivePreviewSession: (session: PreviewSession | null) => void;
  /** Rehydrate review state (playlist, videos, categories) from a preview session */
  loadPreviewSession: (session: PreviewSession) => void;
  /** Alias for loadPreviewSession */
  resumePreviewSession: (session: PreviewSession) => void;
  /** Clear active preview session */
  clearActivePreviewSession: () => void;
  setTokenEstimate: (estimate: TokenEstimate | null) => void;
  setCategories: (categories: CategorySuggestion[]) => void;
  updateCategory: (id: string, updates: Partial<CategorySuggestion>) => void;
  moveVideo: (
    videoId: string,
    fromCategoryId: string,
    toCategoryId: string,
  ) => void;
  removeVideoFromCategory: (videoId: string, categoryId: string) => void;
  mergeCategories: (sourceId: string, targetId: string) => void;
  splitCategory: (
    categoryId: string,
    newCategoryName: string,
    videoIds: string[],
  ) => void;
  renameCategory: (categoryId: string, newName: string) => void;
  setAnalysisProgress: (current: number, total: number) => void;
  setAnalysisLoading: (loading: boolean) => void;
  clearAnalysis: () => void;

  // Execution Actions
  setExecutionStatus: (
    status: 'idle' | 'running' | 'completed' | 'error',
  ) => void;
  setExecutionResult: (result: ExecutionResult | null) => void;
  setExecutionState: (state: ExecutionState | null) => void;
  setExecutionProgress: (
    current: number,
    total: number,
    currentOperation: string,
  ) => void;
  clearExecution: () => void;

  // Backup & Recovery Actions
  setSnapshot: (snapshot: PlaylistSnapshot | null) => void;
  restoreSnapshotComplete: (snapshot: PlaylistSnapshot) => void;
  setCachedAnalysis: (playlistId: string, cache: AnalysisCache) => void;
  getCachedAnalysis: (
    playlistId: string,
    contentHash: string,
  ) => AnalysisCache | null;
  removeCachedAnalysis: (playlistId: string) => void;
  confirmBackup: () => void;
  resetBackupConfirmation: () => void;

  // Global Actions
  reset: () => void;
}

// ============================================================================
// Initial State
// ============================================================================

const initialState = {
  // Auth
  user: null,
  isAuthenticated: false,

  // Playlists
  playlists: [],
  selectedPlaylistId: null,

  // Videos
  videos: [],
  videosLoading: false,
  videosProgress: { current: 0, total: 0 },

  // Analysis
  selectedTier: 'fast' as TierId,
  tierEstimates: null,
  activePreviewSession: null,
  tokenEstimate: null,
  categories: [],
  analysisProgress: { current: 0, total: 0 },
  analysisLoading: false,

  // Execution
  executionStatus: 'idle' as const,
  executionResult: null,
  executionState: null,
  executionProgress: { current: 0, total: 0, currentOperation: '' },

  // Backup & Recovery
  currentSnapshot: null,
  analysisCache: new Map<string, AnalysisCache>(),
  backupConfirmed: false,
};

// ============================================================================
// Store Implementation with Persistence
// ============================================================================

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // --------------------------------------------------------------------------
      // Auth Actions
      // --------------------------------------------------------------------------

      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
        }),

      logout: () =>
        set({
          user: null,
          isAuthenticated: false,
        }),

      // --------------------------------------------------------------------------
      // Playlist Actions
      // --------------------------------------------------------------------------

      setPlaylists: (playlists) => set({ playlists }),

      selectPlaylist: (id) => set({ selectedPlaylistId: id }),

      clearPlaylistSelection: () =>
        set({
          selectedPlaylistId: null,
          videos: [],
          videosProgress: { current: 0, total: 0 },
        }),

      // --------------------------------------------------------------------------
      // Video Actions
      // --------------------------------------------------------------------------

      setVideos: (videos) => set({ videos }),

      setVideosLoading: (loading) => set({ videosLoading: loading }),

      setVideosProgress: (current, total) =>
        set({ videosProgress: { current, total } }),

      clearVideos: () =>
        set({
          videos: [],
          videosLoading: false,
          videosProgress: { current: 0, total: 0 },
        }),

      // --------------------------------------------------------------------------
      // Analysis Actions
      // --------------------------------------------------------------------------

      setSelectedTier: (tier) => set({ selectedTier: tier }),

      setTierEstimates: (estimates) => set({ tierEstimates: estimates }),

      setActivePreviewSession: (session) =>
        set({ activePreviewSession: session }),

      loadPreviewSession: (session) =>
        set((state) => {
          const hasPlaylist = state.playlists.some(
            (p) => p.id === session.playlistId,
          );
          const updatedPlaylists = hasPlaylist
            ? state.playlists
            : [
                ...state.playlists,
                {
                  id: session.playlistId,
                  title: session.playlistTitle,
                  description: '',
                  thumbnailUrl: '',
                  videoCount:
                    session.videosCount || (session.videos?.length ?? 0),
                  updatedAt: session.updatedAt,
                  isWatchLater: false,
                },
              ];

          return {
            playlists: updatedPlaylists,
            activePreviewSession: session,
            selectedPlaylistId: session.playlistId,
            videos: session.videos ?? [],
            categories: session.categories,
            tokenEstimate: session.tokenEstimate ?? null,
            ...(session.tier ? { selectedTier: session.tier } : {}),
          };
        }),

      resumePreviewSession: (session) => get().loadPreviewSession(session),

      clearActivePreviewSession: () => set({ activePreviewSession: null }),

      setTokenEstimate: (estimate) => set({ tokenEstimate: estimate }),

      setCategories: (categories) => set({ categories }),

      updateCategory: (id, updates) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.id === id ? { ...cat, ...updates } : cat,
          ),
        })),

      moveVideo: (videoId, fromCategoryId, toCategoryId) =>
        set((state) => ({
          categories: state.categories.map((cat) => {
            if (cat.id === fromCategoryId) {
              return {
                ...cat,
                videoIds: cat.videoIds.filter((id) => id !== videoId),
              };
            }
            if (cat.id === toCategoryId) {
              return {
                ...cat,
                videoIds: [...cat.videoIds, videoId],
              };
            }
            return cat;
          }),
        })),

      removeVideoFromCategory: (videoId, categoryId) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.id === categoryId
              ? {
                  ...cat,
                  videoIds: cat.videoIds.filter((id) => id !== videoId),
                }
              : cat,
          ),
        })),

      mergeCategories: (sourceId, targetId) =>
        set((state) => {
          const sourceCategory = state.categories.find(
            (cat) => cat.id === sourceId,
          );
          const targetCategory = state.categories.find(
            (cat) => cat.id === targetId,
          );

          if (!sourceCategory || !targetCategory) return state;

          // Merge video IDs (avoid duplicates)
          const mergedVideoIds = Array.from(
            new Set([...targetCategory.videoIds, ...sourceCategory.videoIds]),
          );

          return {
            categories: state.categories
              .filter((cat) => cat.id !== sourceId)
              .map((cat) =>
                cat.id === targetId
                  ? { ...cat, videoIds: mergedVideoIds }
                  : cat,
              ),
          };
        }),

      splitCategory: (categoryId, newCategoryName, videoIds) =>
        set((state) => {
          const originalCategory = state.categories.find(
            (cat) => cat.id === categoryId,
          );

          if (!originalCategory) return state;

          // Remove videos from original category
          const updatedOriginal = {
            ...originalCategory,
            videoIds: originalCategory.videoIds.filter(
              (id) => !videoIds.includes(id),
            ),
          };

          // Create new category with split videos
          const newCategory: CategorySuggestion = {
            id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
            name: newCategoryName,
            videoIds,
            confidence: originalCategory.confidence,
          };

          return {
            categories: [
              ...state.categories.map((cat) =>
                cat.id === categoryId ? updatedOriginal : cat,
              ),
              newCategory,
            ],
          };
        }),

      renameCategory: (categoryId, newName) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.id === categoryId ? { ...cat, name: newName } : cat,
          ),
        })),

      setAnalysisProgress: (current, total) =>
        set({ analysisProgress: { current, total } }),

      setAnalysisLoading: (loading) => set({ analysisLoading: loading }),

      clearAnalysis: () =>
        set({
          tokenEstimate: null,
          tierEstimates: null,
          activePreviewSession: null,
          categories: [],
          analysisProgress: { current: 0, total: 0 },
          analysisLoading: false,
        }),

      // --------------------------------------------------------------------------
      // Execution Actions
      // --------------------------------------------------------------------------

      setExecutionStatus: (status) => set({ executionStatus: status }),

      setExecutionResult: (result) => set({ executionResult: result }),

      setExecutionState: (state) => set({ executionState: state }),

      setExecutionProgress: (current, total, currentOperation) =>
        set({ executionProgress: { current, total, currentOperation } }),

      clearExecution: () =>
        set({
          executionStatus: 'idle',
          executionResult: null,
          executionState: null,
          executionProgress: { current: 0, total: 0, currentOperation: '' },
        }),

      // --------------------------------------------------------------------------
      // Backup & Recovery Actions
      // --------------------------------------------------------------------------

      setSnapshot: (snapshot) => set({ currentSnapshot: snapshot }),

      restoreSnapshotComplete: (snapshot) => {
        const restoredVideos: Video[] = snapshot.videos.map((v) => ({
          id: v.videoId,
          playlistItemId: v.playlistItemId,
          title: v.title,
          description: v.metadata.description || '',
          tags: v.metadata.tags || [],
          categoryId: v.metadata.channelCategory || '',
          thumbnailUrl: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
          duration: '',
          channelName: v.metadata.channelName || '',
          channelCategory: v.metadata.channelCategory || '',
          captions: v.metadata.captions,
          chapters: v.metadata.chapterTitles
            ? v.metadata.chapterTitles.map((t) => ({ title: t, startTime: 0 }))
            : [],
          publishedAt: new Date(snapshot.createdAt).toISOString(),
        }));

        set({
          videos: restoredVideos,
          categories: snapshot.categories || [],
          tokenEstimate: null,
          currentSnapshot: snapshot,
        });
      },

      setCachedAnalysis: (playlistId, cache) =>
        set((state) => {
          const newCache = new Map(state.analysisCache);
          newCache.set(playlistId, cache);
          return { analysisCache: newCache };
        }),

      getCachedAnalysis: (playlistId, contentHash) => {
        const state = get();
        const cache = state.analysisCache.get(playlistId);

        if (!cache) return null;

        // Check if content hash matches
        if (cache.contentHash !== contentHash) return null;

        return cache;
      },

      removeCachedAnalysis: (playlistId) =>
        set((state) => {
          const newCache = new Map(state.analysisCache);
          newCache.delete(playlistId);
          return { analysisCache: newCache };
        }),

      confirmBackup: () => set({ backupConfirmed: true }),

      resetBackupConfirmation: () => set({ backupConfirmed: false }),

      // --------------------------------------------------------------------------
      // Global Actions
      // --------------------------------------------------------------------------

      reset: () =>
        set({
          ...initialState,
          // Create a new Map instance to avoid reference issues
          analysisCache: new Map<string, AnalysisCache>(),
        }),
    }),
    {
      name: 'youtube-playlist-organizer-storage',
      storage: createJSONStorage(() => localStorage),
      // Persist only essential state, exclude loading/progress states
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        playlists: state.playlists,
        selectedPlaylistId: state.selectedPlaylistId,
        videos: state.videos,
        tokenEstimate: state.tokenEstimate,
        selectedTier: state.selectedTier,
        activePreviewSession: state.activePreviewSession,
        categories: state.categories,
        executionResult: state.executionResult,
        executionState: state.executionState,
        currentSnapshot: state.currentSnapshot,
        // Serialize Map to Array of tuples for JSON serialization
        analysisCache: Array.from(state.analysisCache.entries()),
        backupConfirmed: state.backupConfirmed,
      }),
      merge: (persistedState: unknown, currentState: AppState) => {
        const state = persistedState as Partial<AppState> & {
          analysisCache?: [string, AnalysisCache][];
        };
        return {
          ...currentState,
          ...state,
          // Deserialize Array of tuples back to Map
          analysisCache: state.analysisCache
            ? new Map(state.analysisCache)
            : new Map(),
        };
      },
      // Version for migration support
      // v2: removed BYOK apiKey, added selectedTier
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const state = {
          ...((persistedState as Record<string, unknown>) ?? {}),
        };
        if (version < 2) {
          delete state.apiKey;
        }
        if (state.selectedTier !== 'fast' && state.selectedTier !== 'quality') {
          state.selectedTier = 'fast';
        }
        return state as unknown as AppState;
      },
    },
  ),
);

// ============================================================================
// Selector Hooks (for optimized re-renders)
// ============================================================================

export const useUser = () => useAppStore((state) => state.user);
export const useIsAuthenticated = () =>
  useAppStore((state) => state.isAuthenticated);
export const usePlaylists = () => useAppStore((state) => state.playlists);
export const useSelectedPlaylistId = () =>
  useAppStore((state) => state.selectedPlaylistId);
export const useVideos = () => useAppStore((state) => state.videos);
export const useCategories = () => useAppStore((state) => state.categories);
export const useExecutionStatus = () =>
  useAppStore((state) => state.executionStatus);
export const useSelectedTier = () => useAppStore((state) => state.selectedTier);
export const useTierEstimates = () =>
  useAppStore((state) => state.tierEstimates);
export const useActivePreviewSession = () =>
  useAppStore((state) => state.activePreviewSession);
export const useCurrentSnapshot = () =>
  useAppStore((state) => state.currentSnapshot);

// Derived selectors
export const useSelectedPlaylist = () =>
  useAppStore(
    (state) =>
      state.playlists.find((p) => p.id === state.selectedPlaylistId) ?? null,
  );

export const useVideoById = (videoId: string) =>
  useAppStore((state) => state.videos.find((v) => v.id === videoId) ?? null);

export const useCategoryById = (categoryId: string) =>
  useAppStore(
    (state) => state.categories.find((c) => c.id === categoryId) ?? null,
  );

export const useVideosInCategory = (categoryId: string) =>
  useAppStore(
    useShallow((state) => {
      const category = state.categories.find((c) => c.id === categoryId);
      if (!category) return [];
      return state.videos.filter((v) => category.videoIds.includes(v.id));
    }),
  );

export const useHasResumableExecution = () =>
  useAppStore(
    (state) =>
      state.executionState !== null &&
      (state.executionState.status === 'paused' ||
        state.executionState.status === 'in_progress'),
  );

export const useHasCachedAnalysis = (playlistId: string, contentHash: string) =>
  useAppStore((state) => {
    const cache = state.analysisCache.get(playlistId);
    return (
      cache !== null && cache !== undefined && cache.contentHash === contentHash
    );
  });
