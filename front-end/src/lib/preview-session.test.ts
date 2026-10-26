import { describe, it, expect, beforeEach } from 'vitest';
import {
  savePreviewSession,
  getPreviewSession,
  getActivePreviewSessions,
  getLatestPendingPreviewSession,
  updatePreviewSessionCategories,
  updatePreviewSessionStatus,
  discardPreviewSession,
  completePreviewSession,
  clearAllPreviewSessions,
  hasPreviewContentDrifted,
} from './preview-session';
import type { Video, CategorySuggestion } from './types';

const mockVideos: Video[] = [
  {
    id: 'vid-1',
    playlistItemId: 'pli-1',
    title: 'Video One',
    description: 'Description 1',
    tags: ['tag1'],
    categoryId: '10',
    thumbnailUrl: 'https://i.ytimg.com/vi/vid-1/mqdefault.jpg',
    duration: 'PT10M',
    channelName: 'Channel 1',
    channelCategory: 'Education',
    publishedAt: '2026-01-01T00:00:00Z',
  },
];

const mockCategories: CategorySuggestion[] = [
  {
    id: 'cat-1',
    name: 'Tech Tutorials',
    videoIds: ['vid-1'],
    confidence: 0.92,
  },
];

describe('preview-session storage helpers', () => {
  beforeEach(async () => {
    await clearAllPreviewSessions();
  });

  it('saves and retrieves a preview session with tier and model metadata', async () => {
    const saved = await savePreviewSession({
      playlistId: 'PL-1',
      playlistTitle: 'Watch Later',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-abc',
      tokenEstimate: {
        totalTokens: 500,
        estimatedCostUsd: 0.002,
        videosCount: 1,
        avgTokensPerVideo: 500,
      },
      tier: 'quality',
      model: 'claude-sonnet-5-5',
    });

    expect(saved.status).toBe('pending_review');
    expect(saved.tier).toBe('quality');
    expect(saved.model).toBe('claude-sonnet-5-5');
    expect(saved.videosCount).toBe(1);

    const fetched = await getPreviewSession('PL-1');
    expect(fetched).toEqual(saved);
  });

  it('returns active sessions sorted by updatedAt descending', async () => {
    await savePreviewSession({
      playlistId: 'PL-1',
      playlistTitle: 'First Playlist',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-1',
      tier: 'fast',
    });

    // Ensure distinct timestamp
    await new Promise((r) => setTimeout(r, 5));

    await savePreviewSession({
      playlistId: 'PL-2',
      playlistTitle: 'Second Playlist',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-2',
      tier: 'quality',
    });

    const active = await getActivePreviewSessions();
    expect(active).toHaveLength(2);
    expect(active[0].playlistId).toBe('PL-2');
    expect(active[1].playlistId).toBe('PL-1');

    const latest = await getLatestPendingPreviewSession();
    expect(latest?.playlistId).toBe('PL-2');
  });

  it('updates categories in an existing preview session', async () => {
    await savePreviewSession({
      playlistId: 'PL-1',
      playlistTitle: 'Watch Later',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-abc',
      tier: 'fast',
    });

    const newCategories: CategorySuggestion[] = [
      {
        id: 'cat-1',
        name: 'Renamed Category',
        videoIds: ['vid-1'],
        confidence: 0.92,
      },
    ];

    const updated = await updatePreviewSessionCategories('PL-1', newCategories);
    expect(updated?.categories[0].name).toBe('Renamed Category');

    const fetched = await getPreviewSession('PL-1');
    expect(fetched?.categories[0].name).toBe('Renamed Category');
  });

  it('updates session status and hides completed/discarded sessions by default', async () => {
    await savePreviewSession({
      playlistId: 'PL-1',
      playlistTitle: 'Watch Later',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-abc',
    });

    await updatePreviewSessionStatus('PL-1', 'completed');
    expect(await getPreviewSession('PL-1')).toBeNull();
    expect(await getPreviewSession('PL-1', true)).not.toBeNull();
  });

  it('discards and completes preview sessions cleanly', async () => {
    await savePreviewSession({
      playlistId: 'PL-1',
      playlistTitle: 'Watch Later',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-abc',
    });
    await discardPreviewSession('PL-1');
    expect(await getPreviewSession('PL-1', true)).toBeNull();

    await savePreviewSession({
      playlistId: 'PL-2',
      playlistTitle: 'Second',
      videos: mockVideos,
      categories: mockCategories,
      contentHash: 'hash-def',
    });
    await completePreviewSession('PL-2');
    expect(await getPreviewSession('PL-2', true)).toBeNull();
  });

  it('detects content hash drift accurately', () => {
    expect(
      hasPreviewContentDrifted({ contentHash: 'hash-1' }, 'hash-1'),
    ).toBe(false);
    expect(
      hasPreviewContentDrifted({ contentHash: 'hash-1' }, 'hash-2'),
    ).toBe(true);
  });
});
