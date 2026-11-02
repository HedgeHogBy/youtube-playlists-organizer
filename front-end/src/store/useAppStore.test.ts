import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useAppStore,
  useUser,
  useIsAuthenticated,
  usePlaylists,
  useSelectedPlaylistId,
  useVideos,
  useCategories,
  useExecutionStatus,
  useCurrentSnapshot,
  useSelectedPlaylist,
  useVideoById,
  useCategoryById,
  useVideosInCategory,
  useHasResumableExecution,
  useHasCachedAnalysis,
  useSelectedTier,
  useTierEstimates,
  useActivePreviewSession,
} from './useAppStore';
import type {
  User,
  Playlist,
  Video,
  CategorySuggestion,
  AnalysisCache,
  ExecutionResult,
  PlaylistSnapshot,
  SortingPreviewSession,
  TierEstimatesResponse,
} from '@/lib/types';

describe('useAppStore (Actions & State)', () => {
  beforeEach(() => {
    useAppStore.getState().reset();
  });

  describe('Auth Actions', () => {
    it('should set user and update isAuthenticated', () => {
      const mockUser = {
        id: '1',
        channelId: '',
        channelName: 'Test',
        profilePicture: '',
      } as unknown as User;
      useAppStore.getState().setUser(mockUser);

      const state = useAppStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.isAuthenticated).toBe(true);
    });

    it('should handle logout', () => {
      const mockUser = {
        id: '1',
        channelId: '',
        channelName: 'Test',
        profilePicture: '',
      } as unknown as User;
      useAppStore.getState().setUser(mockUser);
      useAppStore.getState().logout();

      const state = useAppStore.getState();
      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('Playlist Actions', () => {
    it('should set playlists', () => {
      const mockPlaylists = [
        {
          id: '1',
          title: 'P1',
          description: '',
          thumbnailUrl: '',
          videoCount: 1,
          updatedAt: '',
          isWatchLater: false,
        },
      ] as unknown as Playlist[];
      useAppStore.getState().setPlaylists(mockPlaylists);

      expect(useAppStore.getState().playlists).toEqual(mockPlaylists);
    });

    it('should select playlist', () => {
      useAppStore.getState().selectPlaylist('playlist-1');
      expect(useAppStore.getState().selectedPlaylistId).toBe('playlist-1');
    });

    it('should clear playlist selection and derived state', () => {
      useAppStore.getState().selectPlaylist('playlist-1');
      useAppStore.getState().setVideos([
        {
          id: 'v1',
          playlistItemId: '',
          title: 'Video 1',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        } as unknown as Video,
      ]);
      useAppStore.getState().setVideosProgress(50, 100);

      useAppStore.getState().clearPlaylistSelection();

      const state = useAppStore.getState();
      expect(state.selectedPlaylistId).toBeNull();
      expect(state.videos).toEqual([]);
      expect(state.videosProgress).toEqual({ current: 0, total: 0 });
    });
  });

  describe('Video Actions', () => {
    it('should set videos', () => {
      const mockVideos = [
        {
          id: 'v1',
          playlistItemId: '',
          title: 'Video 1',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        },
      ] as unknown as Video[];
      useAppStore.getState().setVideos(mockVideos);
      expect(useAppStore.getState().videos).toEqual(mockVideos);
    });

    it('should set videos loading state', () => {
      useAppStore.getState().setVideosLoading(true);
      expect(useAppStore.getState().videosLoading).toBe(true);
    });

    it('should set videos progress', () => {
      useAppStore.getState().setVideosProgress(10, 20);
      expect(useAppStore.getState().videosProgress).toEqual({
        current: 10,
        total: 20,
      });
    });

    it('should clear videos', () => {
      useAppStore.getState().setVideos([
        {
          id: 'v1',
          playlistItemId: '',
          title: 'Video 1',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        } as unknown as Video,
      ]);
      useAppStore.getState().setVideosLoading(true);
      useAppStore.getState().setVideosProgress(10, 20);

      useAppStore.getState().clearVideos();

      const state = useAppStore.getState();
      expect(state.videos).toEqual([]);
      expect(state.videosLoading).toBe(false);
      expect(state.videosProgress).toEqual({ current: 0, total: 0 });
    });
  });

  describe('Analysis Actions', () => {
    const mockCategory: CategorySuggestion = {
      id: 'cat-1',
      name: 'Test Category',
      videoIds: ['v1', 'v2'],
      confidence: 0.9,
    };

    it('should set selected tier', () => {
      expect(useAppStore.getState().selectedTier).toBe('fast');
      useAppStore.getState().setSelectedTier('quality');
      expect(useAppStore.getState().selectedTier).toBe('quality');
    });

    it('should set tier estimates', () => {
      const estimates: TierEstimatesResponse = {
        tiers: [
          {
            tier: 'fast',
            label: 'Fast',
            description: 'Quick categorization',
            model: 'gpt-4o-mini',
            provider: 'openai',
            available: true,
            estimate: {
              totalTokens: 150,
              estimatedCostUsd: 0.001,
              videosCount: 1,
              avgTokensPerVideo: 150,
            },
          },
        ],
        defaultTier: 'fast',
        thresholdUsd: 0.5,
      };
      useAppStore.getState().setTierEstimates(estimates);
      expect(useAppStore.getState().tierEstimates).toEqual(estimates);
    });

    it('should set token estimate', () => {
      const estimate = {
        totalTokens: 30,
        estimatedCostUsd: 0.05,
        videosCount: 1,
        avgTokensPerVideo: 30,
      };
      useAppStore.getState().setTokenEstimate(estimate);
      expect(useAppStore.getState().tokenEstimate).toEqual(estimate);
    });

    it('should set categories', () => {
      useAppStore.getState().setCategories([mockCategory]);
      expect(useAppStore.getState().categories).toEqual([mockCategory]);
    });

    it('should update category without modifying other categories', () => {
      const otherCat: CategorySuggestion = {
        id: 'cat-2',
        name: 'Other',
        videoIds: ['v3'],
        confidence: 0.8,
      };
      useAppStore.getState().setCategories([mockCategory, otherCat]);
      useAppStore.getState().updateCategory('cat-1', { name: 'Updated name' });
      expect(useAppStore.getState().categories[0].name).toBe('Updated name');
      expect(useAppStore.getState().categories[1]).toEqual(otherCat);
    });

    it('should move video between categories without modifying unrelated categories', () => {
      const untouchedCat: CategorySuggestion = {
        id: 'cat-3',
        name: 'Untouched',
        videoIds: ['v4'],
        confidence: 0.7,
      };
      useAppStore
        .getState()
        .setCategories([
          mockCategory,
          { id: 'cat-2', name: 'Other', videoIds: ['v3'], confidence: 0.8 },
          untouchedCat,
        ]);

      useAppStore.getState().moveVideo('v1', 'cat-1', 'cat-2');

      const state = useAppStore.getState();
      expect(state.categories.find((c) => c.id === 'cat-1')?.videoIds).toEqual([
        'v2',
      ]);
      expect(state.categories.find((c) => c.id === 'cat-2')?.videoIds).toEqual([
        'v3',
        'v1',
      ]);
      expect(state.categories.find((c) => c.id === 'cat-3')).toEqual(
        untouchedCat,
      );
    });

    it('should remove video from category without modifying other categories', () => {
      const otherCat: CategorySuggestion = {
        id: 'cat-2',
        name: 'Other',
        videoIds: ['v1', 'v3'],
        confidence: 0.8,
      };
      useAppStore.getState().setCategories([mockCategory, otherCat]);
      useAppStore.getState().removeVideoFromCategory('v1', 'cat-1');

      const state = useAppStore.getState();
      expect(state.categories[0].videoIds).toEqual(['v2']);
      expect(state.categories[1]).toEqual(otherCat);
    });

    it('should merge categories without modifying unrelated categories', () => {
      const untouchedCat: CategorySuggestion = {
        id: 'cat-3',
        name: 'Untouched',
        videoIds: ['v9'],
        confidence: 0.7,
      };
      useAppStore.getState().setCategories([
        untouchedCat,
        mockCategory, // has v1, v2
        { id: 'cat-2', name: 'Other', videoIds: ['v3', 'v1'], confidence: 0.8 },
      ]);

      useAppStore.getState().mergeCategories('cat-2', 'cat-1');

      const state = useAppStore.getState();
      expect(state.categories).toHaveLength(2);
      expect(state.categories[0]).toEqual(untouchedCat);
      expect(state.categories[1].id).toBe('cat-1');
      expect(state.categories[1].videoIds).toEqual(['v1', 'v2', 'v3']);
    });

    it('should do nothing when merging non-existent categories', () => {
      useAppStore.getState().setCategories([mockCategory]);
      useAppStore.getState().mergeCategories('cat-non-existent', 'cat-1');
      expect(useAppStore.getState().categories).toHaveLength(1);
      useAppStore.getState().mergeCategories('cat-1', 'cat-non-existent');
      expect(useAppStore.getState().categories).toHaveLength(1);
    });

    it('should split category without modifying unrelated categories and generate valid id', () => {
      const dateSpy = vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
      const randomSpy = vi
        .spyOn(Math, 'random')
        .mockReturnValue(0.123456789123456);
      const expectedRandomSuffix = (0.123456789123456)
        .toString(36)
        .slice(2, 11);

      const untouchedCat: CategorySuggestion = {
        id: 'cat-2',
        name: 'Untouched',
        videoIds: ['v1', 'v9'],
        confidence: 0.7,
      };
      useAppStore.getState().setCategories([mockCategory, untouchedCat]);

      // split cat-1, extracting v1 into new category
      useAppStore.getState().splitCategory('cat-1', 'New Cat', ['v1']);

      const state = useAppStore.getState();
      expect(state.categories).toHaveLength(3);

      const originalCat = state.categories.find((c) => c.id === 'cat-1');
      expect(originalCat?.videoIds).toEqual(['v2']);

      expect(state.categories.find((c) => c.id === 'cat-2')).toEqual(
        untouchedCat,
      );

      const newCat = state.categories[2];
      expect(newCat.id).toBe(`cat_1700000000000_${expectedRandomSuffix}`);
      expect(newCat.name).toBe('New Cat');
      expect(newCat.videoIds).toEqual(['v1']);
      expect(newCat.confidence).toBe(mockCategory.confidence);

      dateSpy.mockRestore();
      randomSpy.mockRestore();
    });

    it('should do nothing when splitting non-existent category', () => {
      useAppStore.getState().setCategories([mockCategory]);
      useAppStore
        .getState()
        .splitCategory('cat-non-existent', 'New Cat', ['v1']);
      expect(useAppStore.getState().categories).toHaveLength(1);
    });

    it('should rename category without modifying other categories', () => {
      const otherCat: CategorySuggestion = {
        id: 'cat-2',
        name: 'Original Other',
        videoIds: ['v3'],
        confidence: 0.8,
      };
      useAppStore.getState().setCategories([mockCategory, otherCat]);
      useAppStore.getState().renameCategory('cat-1', 'Renamed');
      expect(useAppStore.getState().categories[0].name).toBe('Renamed');
      expect(useAppStore.getState().categories[1]).toEqual(otherCat);
    });

    it('should set analysis loading and progress', () => {
      useAppStore.getState().setAnalysisLoading(true);
      useAppStore.getState().setAnalysisProgress(3, 10);

      const state = useAppStore.getState();
      expect(state.analysisLoading).toBe(true);
      expect(state.analysisProgress).toEqual({ current: 3, total: 10 });
    });

    it('should clear analysis while preserving selectedTier', () => {
      useAppStore.getState().setSelectedTier('quality');
      useAppStore.getState().setTierEstimates({
        tiers: [],
        defaultTier: 'fast',
        thresholdUsd: 0.5,
      });
      useAppStore.getState().setActivePreviewSession({
        playlistId: 'p1',
        playlistTitle: 'T',
        contentHash: 'h',
        videosCount: 0,
        categories: [],
        createdAt: '',
        updatedAt: '',
        status: 'pending_review',
        llmBilled: true,
      });
      useAppStore.getState().setTokenEstimate({
        totalTokens: 0,
        estimatedCostUsd: 0,
        videosCount: 0,
        avgTokensPerVideo: 0,
      });
      useAppStore.getState().setCategories([mockCategory]);
      useAppStore.getState().setAnalysisLoading(true);
      useAppStore.getState().setAnalysisProgress(5, 5);

      useAppStore.getState().clearAnalysis();

      const state = useAppStore.getState();
      expect(state.selectedTier).toBe('quality');
      expect(state.tokenEstimate).toBeNull();
      expect(state.tierEstimates).toBeNull();
      expect(state.activePreviewSession).toBeNull();
      expect(state.categories).toEqual([]);
      expect(state.analysisLoading).toBe(false);
      expect(state.analysisProgress).toEqual({ current: 0, total: 0 });
    });
  });

  describe('Execution Actions', () => {
    it('should set execution status', () => {
      useAppStore.getState().setExecutionStatus('running');
      expect(useAppStore.getState().executionStatus).toBe('running');
    });

    it('should set execution result', () => {
      const result = {
        createdPlaylists: [],
        failedOperations: [],
        removedFromSource: 0,
      } as unknown as ExecutionResult;
      useAppStore.getState().setExecutionResult(result);
      expect(useAppStore.getState().executionResult).toEqual(result);
    });

    it('should set execution state', () => {
      const execState = {
        status: 'paused',
        operations: [],
        currentOperationIndex: 0,
      } as any;
      useAppStore.getState().setExecutionState(execState);
      expect(useAppStore.getState().executionState).toEqual(execState);
    });

    it('should set execution progress', () => {
      useAppStore.getState().setExecutionProgress(1, 10, 'Moving video...');
      expect(useAppStore.getState().executionProgress).toEqual({
        current: 1,
        total: 10,
        currentOperation: 'Moving video...',
      });
    });

    it('should clear execution', () => {
      useAppStore.getState().setExecutionStatus('completed');
      useAppStore.getState().setExecutionResult({
        createdPlaylists: [],
        failedOperations: [],
        removedFromSource: 0,
      } as unknown as ExecutionResult);
      useAppStore.getState().setExecutionState({
        status: 'paused',
        operations: [],
        currentOperationIndex: 0,
      } as any);
      useAppStore.getState().setExecutionProgress(10, 10, 'Done');

      useAppStore.getState().clearExecution();

      const state = useAppStore.getState();
      expect(state.executionStatus).toBe('idle');
      expect(state.executionResult).toBeNull();
      expect(state.executionState).toBeNull();
      expect(state.executionProgress).toEqual({
        current: 0,
        total: 0,
        currentOperation: '',
      });
    });
  });

  describe('Backup & Recovery Actions', () => {
    it('should set snapshot', () => {
      const snapshot = {
        playlistId: 'p1',
        playlistTitle: '',
        createdAt: '',
        videos: [],
        contentHash: 'hash',
      } as unknown as PlaylistSnapshot;
      useAppStore.getState().setSnapshot(snapshot);
      expect(useAppStore.getState().currentSnapshot).toEqual(snapshot);
    });

    it('should manage cached analysis', () => {
      const cache = {
        playlistId: 'p1',
        contentHash: 'hash-1',
        categories: [],
        cachedAt: '',
        expiresAt: '',
      } as unknown as AnalysisCache;

      // Set cache
      useAppStore.getState().setCachedAnalysis('p1', cache);
      expect(useAppStore.getState().analysisCache.get('p1')).toEqual(cache);

      // Get cache with matching hash
      const retrieved = useAppStore
        .getState()
        .getCachedAnalysis('p1', 'hash-1');
      expect(retrieved).toEqual(cache);

      // Get cache with non-matching hash
      const mismatch = useAppStore
        .getState()
        .getCachedAnalysis('p1', 'different-hash');
      expect(mismatch).toBeNull();

      // Get cache for non-existent playlist
      expect(
        useAppStore.getState().getCachedAnalysis('p-nonexistent', 'hash-1'),
      ).toBeNull();

      // Remove cache
      useAppStore.getState().removeCachedAnalysis('p1');
      expect(useAppStore.getState().analysisCache.get('p1')).toBeUndefined();
    });

    it('should restore snapshot completely with populated and empty/missing metadata fields', () => {
      const createdAtIso = '2026-04-15T00:00:00.000Z';
      const snapshot: PlaylistSnapshot = {
        playlistId: 'p1',
        playlistTitle: 'My Playlist',
        createdAt: createdAtIso,
        videos: [
          {
            videoId: 'v1',
            playlistItemId: 'item-1',
            title: 'Video 1',
            position: 0,
            metadata: {
              videoId: 'v1',
              title: 'Video 1',
              description: 'Desc 1',
              tags: ['tag1'],
              channelName: 'Channel 1',
              channelCategory: 'Music',
              captions: 'Captions 1',
              chapterTitles: ['Intro', 'Outro'],
            },
          },
          {
            videoId: 'v2',
            playlistItemId: 'item-2',
            title: 'Minimal Video',
            position: 1,
            metadata: {
              videoId: 'v2',
              title: 'Minimal Video',
              description: '',
              tags: undefined as any,
              channelName: '',
              channelCategory: '',
            },
          },
        ],
        contentHash: 'hash1',
        categories: [
          {
            id: 'c1',
            name: 'Music',
            videoIds: ['v1'],
            confidence: 1,
          },
        ],
      };

      useAppStore.getState().setTokenEstimate({
        totalTokens: 50,
        estimatedCostUsd: 0.01,
        videosCount: 1,
        avgTokensPerVideo: 50,
      });
      useAppStore.getState().restoreSnapshotComplete(snapshot);

      const state = useAppStore.getState();
      expect(state.currentSnapshot).toEqual(snapshot);
      expect(state.tokenEstimate).toBeNull();
      expect(state.categories).toEqual(snapshot.categories);
      expect(state.videos).toEqual([
        {
          id: 'v1',
          playlistItemId: 'item-1',
          title: 'Video 1',
          description: 'Desc 1',
          tags: ['tag1'],
          categoryId: 'Music',
          thumbnailUrl: 'https://i.ytimg.com/vi/v1/mqdefault.jpg',
          duration: '',
          channelName: 'Channel 1',
          channelCategory: 'Music',
          captions: 'Captions 1',
          chapters: [
            { title: 'Intro', startTime: 0 },
            { title: 'Outro', startTime: 0 },
          ],
          publishedAt: createdAtIso,
        },
        {
          id: 'v2',
          playlistItemId: 'item-2',
          title: 'Minimal Video',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: 'https://i.ytimg.com/vi/v2/mqdefault.jpg',
          duration: '',
          channelName: '',
          channelCategory: '',
          captions: undefined,
          chapters: [],
          publishedAt: createdAtIso,
        },
      ]);

      // Also test snapshot without categories
      const snapshotNoCats: PlaylistSnapshot = {
        ...snapshot,
        categories: undefined,
      };
      useAppStore.getState().restoreSnapshotComplete(snapshotNoCats);
      expect(useAppStore.getState().categories).toEqual([]);
    });

    it('should handle backup confirmation', () => {
      useAppStore.getState().confirmBackup();
      expect(useAppStore.getState().backupConfirmed).toBe(true);

      useAppStore.getState().resetBackupConfirmation();
      expect(useAppStore.getState().backupConfirmed).toBe(false);
    });

    it('should manage preview session (setActivePreviewSession, loadPreviewSession, resumePreviewSession, clearActivePreviewSession)', () => {
      const existingPlaylist: Playlist = {
        id: 'existing-pl',
        title: 'Existing',
        description: 'desc',
        thumbnailUrl: 'thumb',
        videoCount: 10,
        updatedAt: '2026-01-01T00:00:00.000Z',
        isWatchLater: false,
      };
      useAppStore.getState().setPlaylists([existingPlaylist]);

      const mockSession: SortingPreviewSession = {
        playlistId: 'pl-99',
        playlistTitle: 'Saved Preview Playlist',
        contentHash: 'hash-99',
        videosCount: 5,
        videos: [
          {
            id: 'v1',
            playlistItemId: 'pi-1',
            title: 'Vid 1',
            description: '',
            tags: [],
            categoryId: '',
            thumbnailUrl: '',
            duration: 'PT1M',
            channelName: 'Chan',
            channelCategory: '',
            publishedAt: '',
          },
        ],
        categories: [
          {
            id: 'c1',
            name: 'Cat 1',
            videoIds: ['v1'],
            confidence: 0.9,
          },
        ],
        tokenEstimate: {
          totalTokens: 300,
          estimatedCostUsd: 0.0003,
          videosCount: 5,
          avgTokensPerVideo: 60,
        },
        tier: 'quality',
        createdAt: '2026-09-05T10:00:00.000Z',
        updatedAt: '2026-09-05T10:00:00.000Z',
        status: 'pending_review',
        llmBilled: true,
      };

      // setActivePreviewSession directly
      useAppStore.getState().setActivePreviewSession(mockSession);
      expect(useAppStore.getState().activePreviewSession).toEqual(mockSession);

      // resumePreviewSession adds missing playlist to playlists list and sets tier & tokenEstimate
      useAppStore.getState().setSelectedTier('fast');
      useAppStore.getState().resumePreviewSession(mockSession);

      let state = useAppStore.getState();
      expect(state.selectedPlaylistId).toBe('pl-99');
      expect(state.videos).toEqual(mockSession.videos);
      expect(state.categories).toEqual(mockSession.categories);
      expect(state.tokenEstimate).toEqual(mockSession.tokenEstimate);
      expect(state.selectedTier).toBe('quality');
      expect(state.activePreviewSession).toEqual(mockSession);
      expect(state.playlists).toEqual([
        existingPlaylist,
        {
          id: 'pl-99',
          title: 'Saved Preview Playlist',
          description: '',
          thumbnailUrl: '',
          videoCount: 5,
          updatedAt: '2026-09-05T10:00:00.000Z',
          isWatchLater: false,
        },
      ]);

      // Calling loadPreviewSession when playlist already exists does not duplicate it,
      // and when videos/tokenEstimate/tier are omitted falls back to [], null, and keeps selectedTier
      const sessionForExistingPlaylist: SortingPreviewSession = {
        playlistId: 'pl-99',
        playlistTitle: 'Saved Preview Playlist',
        contentHash: 'hash-99',
        videosCount: 0,
        categories: [],
        createdAt: '2026-09-05T10:00:00.000Z',
        updatedAt: '2026-09-05T10:00:00.000Z',
        status: 'pending_review',
        llmBilled: true,
      };
      useAppStore.getState().loadPreviewSession(sessionForExistingPlaylist);
      state = useAppStore.getState();
      expect(state.playlists).toHaveLength(2);
      expect(state.videos).toEqual([]);
      expect(state.tokenEstimate).toBeNull();
      expect(state.selectedTier).toBe('quality');

      // When videosCount is 0 and playlist is new, falls back to session.videos?.length ?? 0
      const sessionWithVideosLengthFallback: SortingPreviewSession = {
        playlistId: 'pl-fallback-len',
        playlistTitle: 'Fallback Len',
        contentHash: 'hash-fb',
        videosCount: 0,
        videos: mockSession.videos,
        categories: [],
        createdAt: '2026-09-05T10:00:00.000Z',
        updatedAt: '2026-09-05T10:00:00.000Z',
        status: 'pending_review',
        llmBilled: false,
      };
      useAppStore
        .getState()
        .loadPreviewSession(sessionWithVideosLengthFallback);
      expect(
        useAppStore.getState().playlists.find((p) => p.id === 'pl-fallback-len')
          ?.videoCount,
      ).toBe(1);

      const sessionWithZeroLengthFallback: SortingPreviewSession = {
        playlistId: 'pl-zero-len',
        playlistTitle: 'Zero Len',
        contentHash: 'hash-zero',
        videosCount: 0,
        categories: [],
        createdAt: '2026-09-05T10:00:00.000Z',
        updatedAt: '2026-09-05T10:00:00.000Z',
        status: 'pending_review',
        llmBilled: false,
      };
      useAppStore.getState().loadPreviewSession(sessionWithZeroLengthFallback);
      expect(
        useAppStore.getState().playlists.find((p) => p.id === 'pl-zero-len')
          ?.videoCount,
      ).toBe(0);

      useAppStore.getState().clearActivePreviewSession();
      expect(useAppStore.getState().activePreviewSession).toBeNull();
    });
  });

  describe('Global Actions & Persistence', () => {
    it('should fully reset state to exact initialState values', () => {
      useAppStore.getState().setUser({
        id: '1',
        channelId: '',
        channelName: '',
        profilePicture: '',
      } as unknown as User);
      useAppStore.getState().setPlaylists([
        {
          id: 'p1',
          title: 'P1',
          description: '',
          thumbnailUrl: '',
          videoCount: 1,
          updatedAt: '',
          isWatchLater: false,
        } as unknown as Playlist,
      ]);
      useAppStore.getState().setVideosLoading(true);
      useAppStore.getState().setExecutionStatus('running');
      useAppStore.getState().setExecutionProgress(3, 5, 'Running op');
      useAppStore.getState().setSelectedTier('quality');
      useAppStore.getState().setCachedAnalysis('p1', {
        playlistId: 'p1',
        contentHash: 'h',
        categories: [],
        cachedAt: '',
        expiresAt: '',
      } as unknown as AnalysisCache);
      useAppStore.getState().confirmBackup();

      useAppStore.getState().reset();

      const state = useAppStore.getState();
      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
      expect(state.playlists).toEqual([]);
      expect(state.videosLoading).toBe(false);
      expect(state.executionStatus).toBe('idle');
      expect(state.executionProgress).toEqual({
        current: 0,
        total: 0,
        currentOperation: '',
      });
      expect(state.selectedTier).toBe('fast');
      expect(state.analysisCache.size).toBe(0);
      expect(state.backupConfirmed).toBe(false);
    });

    it('should configure persist options (name, partialize, merge, migrate) properly', () => {
      const persistOptions = (useAppStore as any).persist.getOptions();
      expect(persistOptions.name).toBe('youtube-playlist-organizer-storage');
      expect(persistOptions.version).toBe(2);

      const cacheEntry: AnalysisCache = {
        playlistId: 'p1',
        contentHash: 'h1',
        categories: [],
        cachedAt: '2024-01-01',
        expiresAt: '2024-01-02',
      };
      useAppStore.getState().setCachedAnalysis('p1', cacheEntry);
      useAppStore.getState().setVideosLoading(true);
      useAppStore.getState().setSelectedTier('quality');

      const partialized = persistOptions.partialize(useAppStore.getState());
      expect(partialized.selectedTier).toBe('quality');
      expect(partialized.analysisCache).toEqual([['p1', cacheEntry]]);
      expect(partialized).not.toHaveProperty('videosLoading');

      // Test merge with persisted analysisCache
      const merged = persistOptions.merge(
        { analysisCache: [['p1', cacheEntry]] },
        useAppStore.getState(),
      );
      expect(merged.analysisCache).toBeInstanceOf(Map);
      expect(merged.analysisCache.get('p1')).toEqual(cacheEntry);

      // Test merge without analysisCache
      const mergedEmpty = persistOptions.merge({}, useAppStore.getState());
      expect(mergedEmpty.analysisCache).toBeInstanceOf(Map);
      expect(mergedEmpty.analysisCache.size).toBe(0);

      // Test migrate from version < 2 (e.g. version 1) deletes apiKey and defaults invalid selectedTier to 'fast'
      const migratedV1 = persistOptions.migrate(
        { apiKey: 'old-secret', playlists: ['p'] },
        1,
      );
      expect(migratedV1).toEqual({ playlists: ['p'], selectedTier: 'fast' });
      expect(migratedV1).not.toHaveProperty('apiKey');

      // Test migrate with null/undefined persistedState
      expect(persistOptions.migrate(null, 1)).toEqual({ selectedTier: 'fast' });

      // Test migrate when version === 2 preserves valid selectedTier ('fast' or 'quality') and does not delete apiKey
      const migratedV2Quality = persistOptions.migrate(
        { selectedTier: 'quality', apiKey: 'keep-on-v2' },
        2,
      );
      expect(migratedV2Quality).toEqual({
        selectedTier: 'quality',
        apiKey: 'keep-on-v2',
      });

      const migratedV2Fast = persistOptions.migrate(
        { selectedTier: 'fast' },
        2,
      );
      expect(migratedV2Fast).toEqual({ selectedTier: 'fast' });

      const migratedV2InvalidTier = persistOptions.migrate(
        { selectedTier: 'invalid-tier' },
        2,
      );
      expect(migratedV2InvalidTier).toEqual({ selectedTier: 'fast' });
    });
  });

  describe('Selector Hooks', () => {
    it('should return simple state values', () => {
      const mockUser = {
        id: '1',
        channelId: '',
        channelName: '',
        profilePicture: '',
      } as unknown as User;
      const mockPlaylists = [
        {
          id: 'p1',
          title: 'P1',
          description: '',
          thumbnailUrl: '',
          videoCount: 1,
          updatedAt: '',
          isWatchLater: false,
        },
      ] as unknown as Playlist[];
      const mockVideos = [
        {
          id: 'v1',
          title: 'V1',
          playlistItemId: '',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        },
      ] as unknown as Video[];
      const mockCategories = [
        { id: 'c1', name: 'C1', videoIds: [], confidence: 1 },
      ] as unknown as CategorySuggestion[];
      const mockSnapshot = {
        playlistId: 'p1',
        playlistTitle: '',
        createdAt: '',
        videos: [],
        contentHash: 'hash',
      } as unknown as PlaylistSnapshot;

      useAppStore.setState({
        user: mockUser,
        isAuthenticated: true,
        playlists: mockPlaylists,
        selectedPlaylistId: 'p1',
        videos: mockVideos,
        categories: mockCategories,
        executionStatus: 'running',
        currentSnapshot: mockSnapshot,
      });

      expect(renderHook(() => useUser()).result.current).toEqual(mockUser);
      expect(renderHook(() => useIsAuthenticated()).result.current).toBe(true);
      expect(renderHook(() => usePlaylists()).result.current).toEqual(
        mockPlaylists,
      );
      expect(renderHook(() => useSelectedPlaylistId()).result.current).toBe(
        'p1',
      );
      expect(renderHook(() => useVideos()).result.current).toEqual(mockVideos);
      expect(renderHook(() => useCategories()).result.current).toEqual(
        mockCategories,
      );
      expect(renderHook(() => useExecutionStatus()).result.current).toBe(
        'running',
      );
      expect(renderHook(() => useCurrentSnapshot()).result.current).toEqual(
        mockSnapshot,
      );
      expect(renderHook(() => useSelectedTier()).result.current).toBe('fast');
      expect(renderHook(() => useTierEstimates()).result.current).toBeNull();
      expect(
        renderHook(() => useActivePreviewSession()).result.current,
      ).toBeNull();
    });

    it('should return derived state values across multiple playlists, execution statuses, and cache states', () => {
      const mockPlaylists = [
        {
          id: 'p0',
          title: 'P0',
          description: '',
          thumbnailUrl: '',
          videoCount: 2,
          updatedAt: '',
          isWatchLater: false,
        },
        {
          id: 'p1',
          title: 'P1',
          description: '',
          thumbnailUrl: '',
          videoCount: 1,
          updatedAt: '',
          isWatchLater: false,
        },
      ] as unknown as Playlist[];
      const mockVideos = [
        {
          id: 'v1',
          playlistItemId: '',
          title: 'V1',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        },
        {
          id: 'v2',
          playlistItemId: '',
          title: 'V2',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: '',
          channelCategory: '',
          publishedAt: '',
        },
      ] as unknown as Video[];
      const mockCategories = [
        { id: 'c1', name: 'C1', videoIds: ['v1'], confidence: 1 },
      ] as unknown as CategorySuggestion[];
      const mockCache = {
        playlistId: 'p1',
        contentHash: 'hash1',
        categories: [],
        cachedAt: '',
        expiresAt: '',
      } as unknown as AnalysisCache;

      const cacheMap = new Map();
      cacheMap.set('p1', mockCache);

      useAppStore.setState({
        playlists: mockPlaylists,
        selectedPlaylistId: 'p1',
        videos: mockVideos,
        categories: mockCategories,
        executionState: {
          status: 'paused',
          operations: [],
          currentOperationIndex: 0,
        } as any,
        analysisCache: cacheMap,
      });

      expect(renderHook(() => useSelectedPlaylist()).result.current).toEqual(
        mockPlaylists[1],
      );
      act(() => {
        useAppStore.setState({ selectedPlaylistId: 'non-existent' });
      });
      expect(renderHook(() => useSelectedPlaylist()).result.current).toBeNull();

      expect(renderHook(() => useVideoById('v1')).result.current).toEqual(
        mockVideos[0],
      );
      expect(
        renderHook(() => useVideoById('v-missing')).result.current,
      ).toBeNull();

      expect(renderHook(() => useCategoryById('c1')).result.current).toEqual(
        mockCategories[0],
      );
      expect(
        renderHook(() => useCategoryById('c-missing')).result.current,
      ).toBeNull();

      expect(
        renderHook(() => useVideosInCategory('c1')).result.current,
      ).toEqual([mockVideos[0]]);
      expect(
        renderHook(() => useVideosInCategory('c-missing')).result.current,
      ).toEqual([]);

      // Test useHasResumableExecution across all status values and null
      expect(renderHook(() => useHasResumableExecution()).result.current).toBe(
        true,
      ); // paused
      act(() => {
        useAppStore.setState({
          executionState: {
            status: 'in_progress',
            operations: [],
            currentOperationIndex: 0,
          } as any,
        });
      });
      expect(renderHook(() => useHasResumableExecution()).result.current).toBe(
        true,
      ); // in_progress
      act(() => {
        useAppStore.setState({
          executionState: {
            status: 'completed',
            operations: [],
            currentOperationIndex: 0,
          } as any,
        });
      });
      expect(renderHook(() => useHasResumableExecution()).result.current).toBe(
        false,
      ); // completed
      act(() => {
        useAppStore.setState({
          executionState: {
            status: 'failed',
            operations: [],
            currentOperationIndex: 0,
          } as any,
        });
      });
      expect(renderHook(() => useHasResumableExecution()).result.current).toBe(
        false,
      ); // failed
      act(() => {
        useAppStore.setState({ executionState: null });
      });
      expect(renderHook(() => useHasResumableExecution()).result.current).toBe(
        false,
      ); // null

      // Test cached analysis derivation
      expect(
        renderHook(() => useHasCachedAnalysis('p1', 'hash1')).result.current,
      ).toBe(true);
      expect(
        renderHook(() => useHasCachedAnalysis('p1', 'hash-wrong')).result
          .current,
      ).toBe(false);
      expect(
        renderHook(() => useHasCachedAnalysis('p-wrong', 'hash1')).result
          .current,
      ).toBe(false);
      cacheMap.set('p-null', null);
      expect(
        renderHook(() => useHasCachedAnalysis('p-null', 'hash1')).result
          .current,
      ).toBe(false);
    });
  });
});
