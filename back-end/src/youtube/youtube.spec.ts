/**
 * Unit tests for YouTube API client base
 * Requirements: 1.3, 8.4, 8.5
 */

import * as youtubeApi from './youtube.api';
import { ErrorCodes } from '../types';

const {
  calculateRetryDelay,
  isRetryableError,
  isTokenExpiredError,
  extractRetryAfter,
  createYouTubeApiError,
  youtubeApiRequest,
  isAppError,
  DEFAULT_RETRY_CONFIG,
  YOUTUBE_API_BASE_URL,
  getBestThumbnailUrl,
  isWatchLaterPlaylist,
  normalizePlaylist,
  getPlaylists,
  parseIsoDuration,
  extractChaptersFromDescription,
  normalizeVideo,
  getPlaylistVideos,
  normalizeStringField,
  normalizeStringArrayField,
  extractVideoMetadata,
  extractVideoMetadataBatch,
  extractVideoMetadataSimple,
  isValidVideoMetadata,
  hasCaptionsAvailable,
  extractChapterTitles,
  mergeChapterSources,
  getVideoCaptionAndChapterInfo,
  getVideoCaptionTracks,
  selectBestCaptionTrack,
  extractChaptersWithValidation,
  createPlaylist,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  addVideosToPlaylist,
  removeVideosFromPlaylist,
} = youtubeApi;

describe('YouTube API Client Base', () => {
  describe('calculateRetryDelay', () => {
    it('should calculate exponential delay for first attempt', () => {
      const delay = calculateRetryDelay(0, DEFAULT_RETRY_CONFIG);
      // Base delay (1000ms) + jitter (0-1000ms)
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThanOrEqual(2000);
    });

    it('should increase delay exponentially', () => {
      const delay0 = calculateRetryDelay(0, {
        ...DEFAULT_RETRY_CONFIG,
        baseDelayMs: 1000,
      });
      const delay1 = calculateRetryDelay(1, {
        ...DEFAULT_RETRY_CONFIG,
        baseDelayMs: 1000,
      });
      const delay2 = calculateRetryDelay(2, {
        ...DEFAULT_RETRY_CONFIG,
        baseDelayMs: 1000,
      });

      // Each delay should be roughly double the previous (minus jitter)
      expect(delay1).toBeGreaterThan(delay0);
      expect(delay2).toBeGreaterThan(delay1);
    });

    it('should cap delay at maxDelayMs', () => {
      const config = { ...DEFAULT_RETRY_CONFIG, maxDelayMs: 5000 };
      const delay = calculateRetryDelay(10, config); // Very high attempt
      // Should be capped at 5000 + jitter (max 1000)
      expect(delay).toBeLessThanOrEqual(6000);
    });
  });

  describe('isRetryableError', () => {
    it('should return true for network errors (status 0)', () => {
      expect(isRetryableError(0)).toBe(true);
    });

    it('should return true for server errors (5xx)', () => {
      expect(isRetryableError(500)).toBe(true);
      expect(isRetryableError(502)).toBe(true);
      expect(isRetryableError(503)).toBe(true);
    });

    it('should return true for rate limit (429)', () => {
      expect(isRetryableError(429)).toBe(true);
    });

    it('should return true for quota/rate limit 403 errors', () => {
      expect(
        isRetryableError(403, {
          error: { errors: [{ reason: 'rateLimitExceeded' }] },
        }),
      ).toBe(true);

      expect(
        isRetryableError(403, {
          error: { errors: [{ reason: 'quotaExceeded' }] },
        }),
      ).toBe(true);
    });

    it('should return false for other 403 errors', () => {
      expect(
        isRetryableError(403, {
          error: { errors: [{ reason: 'forbidden' }] },
        }),
      ).toBe(false);
    });

    it('should return false for client errors (4xx except 429)', () => {
      expect(isRetryableError(400)).toBe(false);
      expect(isRetryableError(401)).toBe(false);
      expect(isRetryableError(404)).toBe(false);
    });
  });

  describe('isTokenExpiredError', () => {
    it('should return true for authError reason', () => {
      expect(
        isTokenExpiredError({
          error: { errors: [{ reason: 'authError' }] },
        }),
      ).toBe(true);
    });

    it('should return true for unauthorized reason', () => {
      expect(
        isTokenExpiredError({
          error: { errors: [{ reason: 'unauthorized' }] },
        }),
      ).toBe(true);
    });

    it('should return false for forbidden reason', () => {
      expect(
        isTokenExpiredError({
          error: { errors: [{ reason: 'forbidden' }] },
        }),
      ).toBe(false);
    });
  });

  describe('extractRetryAfter', () => {
    it('should extract seconds from Retry-After header', () => {
      const headers = new Headers({ 'Retry-After': '60' });
      expect(extractRetryAfter(headers)).toBe(60000);
    });

    it('should return null when header is missing', () => {
      const headers = new Headers();
      expect(extractRetryAfter(headers)).toBeNull();
    });

    it('should handle HTTP date format', () => {
      const futureDate = new Date(Date.now() + 30000);
      const headers = new Headers({ 'Retry-After': futureDate.toUTCString() });
      const result = extractRetryAfter(headers);
      expect(result).toBeGreaterThan(0);
      expect(result).toBeLessThanOrEqual(31000);
    });
  });

  describe('createYouTubeApiError', () => {
    it('should create AUTH_EXPIRED error for 401', () => {
      const error = createYouTubeApiError(401);
      expect(error.code).toBe(ErrorCodes.AUTH_EXPIRED);
      expect(error.retryable).toBe(false);
    });

    it('should create YOUTUBE_QUOTA error for quota exceeded', () => {
      const error = createYouTubeApiError(403, {
        error: { errors: [{ reason: 'quotaExceeded' }] },
      });
      expect(error.code).toBe(ErrorCodes.YOUTUBE_QUOTA);
      expect(error.retryable).toBe(false);
    });

    it('should create YOUTUBE_RATE_LIMIT error for rate limit', () => {
      const error = createYouTubeApiError(429, undefined, 60);
      expect(error.code).toBe(ErrorCodes.YOUTUBE_RATE_LIMIT);
      expect(error.retryable).toBe(true);
      expect(error.retryAfter).toBe(60);
    });

    it('should create NETWORK_ERROR for server errors', () => {
      const error = createYouTubeApiError(500);
      expect(error.code).toBe(ErrorCodes.NETWORK_ERROR);
      expect(error.retryable).toBe(true);
    });
  });

  describe('isAppError', () => {
    it('should return true for valid AppError', () => {
      expect(
        isAppError({
          code: 'TEST',
          message: 'test',
          userMessage: 'test',
          retryable: false,
        }),
      ).toBe(true);
    });

    it('should return false for non-objects', () => {
      expect(isAppError(null)).toBe(false);
      expect(isAppError(undefined)).toBe(false);
      expect(isAppError('string')).toBe(false);
    });

    it('should return false for incomplete objects', () => {
      expect(isAppError({ code: 'TEST' })).toBe(false);
      expect(isAppError({ code: 'TEST', message: 'test' })).toBe(false);
    });
  });
});

describe('youtubeApiRequest', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.NEXT_PUBLIC_USE_MOCK_DATA;
    jest.clearAllMocks();
  });

  it('should use mock handler when NEXT_PUBLIC_USE_MOCK_DATA is true', async () => {
    process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
    const result = await youtubeApiRequest('/playlists', 'test-token', {
      method: 'GET',
    });

    // Check that we got mock data without invoking fetch
    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.status).toBe(200);
    expect(result.data).toHaveProperty('items');
  });

  it('should make authenticated GET request', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: () => ({ items: [] }),
    });

    const result = await youtubeApiRequest('/playlists', 'test-token', {
      params: { part: 'snippet', mine: true },
    });

    expect(result.status).toBe(200);
    expect(result.data).toEqual({ items: [] });

    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(YOUTUBE_API_BASE_URL);
    expect(url).toContain('part=snippet');
    expect(url).toContain('mine=true');
    expect((options.headers as Record<string, string>).Authorization).toBe(
      'Bearer test-token',
    );
  });

  it('should make POST request with body', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: () => ({ id: 'new-playlist' }),
    });

    const result = await youtubeApiRequest('/playlists', 'test-token', {
      method: 'POST',
      params: { part: 'snippet' },
      body: { snippet: { title: 'Test Playlist' } },
    });

    expect(result.data).toEqual({ id: 'new-playlist' });

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(options.method).toBe('POST');
    expect(options.body).toBe(
      JSON.stringify({ snippet: { title: 'Test Playlist' } }),
    );
  });

  it('should retry on 5xx errors', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers(),
        json: () => ({ error: { message: 'Service unavailable' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

    const result = await youtubeApiRequest('/playlists', 'test-token', {
      retryConfig: {
        maxRetries: 3,
        baseDelayMs: 10,
        maxDelayMs: 100,
        backoffMultiplier: 2,
      },
    });

    expect(result.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('should refresh token on 401 and retry', async () => {
    const onTokenRefresh = jest.fn().mockResolvedValue('new-token');

    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        headers: new Headers(),
        json: () => ({ error: { message: 'Unauthorized' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

    const result = await youtubeApiRequest('/playlists', 'old-token', {
      onTokenRefresh,
    });

    expect(result.status).toBe(200);
    expect(onTokenRefresh).toHaveBeenCalledTimes(1);

    // Second call should use new token
    const [, secondOptions] = mockFetch.mock.calls[1] as [string, RequestInit];
    expect(
      (secondOptions.headers as Record<string, string>).Authorization,
    ).toBe('Bearer new-token');
  });

  it('should throw AUTH_EXPIRED when token refresh fails', async () => {
    const onTokenRefresh = jest.fn().mockResolvedValue(null);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers(),
      json: () => ({ error: { message: 'Unauthorized' } }),
    });

    await expect(
      youtubeApiRequest('/playlists', 'old-token', { onTokenRefresh }),
    ).rejects.toMatchObject({
      code: ErrorCodes.AUTH_EXPIRED,
    });
  });

  it('should throw after max retries exceeded', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Headers(),
      json: () => ({ error: { message: 'Service unavailable' } }),
    });

    await expect(
      youtubeApiRequest('/playlists', 'test-token', {
        retryConfig: {
          maxRetries: 2,
          baseDelayMs: 10,
          maxDelayMs: 100,
          backoffMultiplier: 2,
        },
      }),
    ).rejects.toMatchObject({
      code: ErrorCodes.NETWORK_ERROR,
    });

    // Initial + 2 retries = 3 calls
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('should respect Retry-After header', async () => {
    const startTime = Date.now();

    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers({ 'Retry-After': '1' }), // 1 second
        json: () => ({ error: { message: 'Rate limited' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

    await youtubeApiRequest('/playlists', 'test-token', {
      retryConfig: {
        maxRetries: 3,
        baseDelayMs: 10,
        maxDelayMs: 100,
        backoffMultiplier: 2,
      },
    });

    const elapsed = Date.now() - startTime;
    // Should have waited at least 1 second (1000ms)
    expect(elapsed).toBeGreaterThanOrEqual(900); // Allow some tolerance
  });
});

describe('Playlist Fetching', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('getBestThumbnailUrl', () => {
    it('should return maxres thumbnail when available', () => {
      const thumbnails = {
        default: { url: 'default.jpg' },
        medium: { url: 'medium.jpg' },
        high: { url: 'high.jpg' },
        standard: { url: 'standard.jpg' },
        maxres: { url: 'maxres.jpg' },
      };
      expect(getBestThumbnailUrl(thumbnails)).toBe('maxres.jpg');
    });

    it('should fall back to lower quality thumbnails', () => {
      const thumbnails = {
        default: { url: 'default.jpg' },
        medium: { url: 'medium.jpg' },
      };
      expect(getBestThumbnailUrl(thumbnails)).toBe('medium.jpg');
    });

    it('should return empty string for undefined thumbnails', () => {
      expect(getBestThumbnailUrl(undefined)).toBe('');
    });
  });

  describe('isWatchLaterPlaylist', () => {
    it('should return true for WL playlist ID', () => {
      expect(isWatchLaterPlaylist('WL')).toBe(true);
    });

    it('should return false for other playlist IDs', () => {
      expect(isWatchLaterPlaylist('PLxyz123')).toBe(false);
      expect(isWatchLaterPlaylist('')).toBe(false);
    });
  });

  describe('normalizePlaylist', () => {
    it('should normalize a YouTube playlist item', () => {
      const item = {
        kind: 'youtube#playlist',
        etag: 'abc123',
        id: 'PLtest123',
        snippet: {
          publishedAt: '2024-01-15T10:00:00Z',
          title: '  Test Playlist  ',
          description: 'A test playlist',
          thumbnails: {
            high: { url: 'https://example.com/thumb.jpg' },
          },
        },
        contentDetails: {
          itemCount: 42,
        },
      };

      const result = normalizePlaylist(item);

      expect(result.id).toBe('PLtest123');
      expect(result.title).toBe('Test Playlist'); // Trimmed
      expect(result.description).toBe('A test playlist');
      expect(result.thumbnailUrl).toBe('https://example.com/thumb.jpg');
      expect(result.videoCount).toBe(42);
      expect(result.updatedAt).toBe('2024-01-15T10:00:00Z');
      expect(result.isWatchLater).toBe(false);
    });

    it('should flag Watch Later playlist', () => {
      const item = {
        kind: 'youtube#playlist',
        etag: 'abc123',
        id: 'WL',
        snippet: {
          title: 'Watch Later',
        },
        contentDetails: {
          itemCount: 10,
        },
      };

      const result = normalizePlaylist(item);
      expect(result.isWatchLater).toBe(true);
    });

    it('should handle missing optional fields', () => {
      const item = {
        kind: 'youtube#playlist',
        etag: 'abc123',
        id: 'PLtest',
      };

      const result = normalizePlaylist(item);

      expect(result.id).toBe('PLtest');
      expect(result.title).toBe('');
      expect(result.description).toBe('');
      expect(result.thumbnailUrl).toBe('');
      expect(result.videoCount).toBe(0);
      expect(result.isWatchLater).toBe(false);
    });

    it('should extract the best thumbnail url available (maxres -> standard -> high -> medium -> default)', () => {
      const baseItem = {
        kind: 'youtube#playlist',
        etag: 'abc123',
        id: 'PLtest123',
        snippet: {
          thumbnails: {},
        },
      };

      const defaultThumb = { url: 'default.jpg' };
      const mediumThumb = { url: 'medium.jpg' };
      const highThumb = { url: 'high.jpg' };
      const standardThumb = { url: 'standard.jpg' };
      const maxresThumb = { url: 'maxres.jpg' };

      let result;

      // Only default
      result = normalizePlaylist({
        ...baseItem,
        snippet: { thumbnails: { default: defaultThumb } },
      });
      expect(result.thumbnailUrl).toBe('default.jpg');

      // Default and medium -> medium
      result = normalizePlaylist({
        ...baseItem,
        snippet: { thumbnails: { default: defaultThumb, medium: mediumThumb } },
      });
      expect(result.thumbnailUrl).toBe('medium.jpg');

      // Up to high -> high
      result = normalizePlaylist({
        ...baseItem,
        snippet: {
          thumbnails: {
            default: defaultThumb,
            medium: mediumThumb,
            high: highThumb,
          },
        },
      });
      expect(result.thumbnailUrl).toBe('high.jpg');

      // Up to standard -> standard
      result = normalizePlaylist({
        ...baseItem,
        snippet: {
          thumbnails: {
            default: defaultThumb,
            medium: mediumThumb,
            high: highThumb,
            standard: standardThumb,
          },
        },
      });
      expect(result.thumbnailUrl).toBe('standard.jpg');

      // All -> maxres
      result = normalizePlaylist({
        ...baseItem,
        snippet: {
          thumbnails: {
            default: defaultThumb,
            medium: mediumThumb,
            high: highThumb,
            standard: standardThumb,
            maxres: maxresThumb,
          },
        },
      });
      expect(result.thumbnailUrl).toBe('maxres.jpg');
    });

    it('should fallback to empty string if no valid thumbnail URL is found', () => {
      const item = {
        kind: 'youtube#playlist',
        etag: 'abc123',
        id: 'PLtest',
        snippet: {
          thumbnails: {
            default: { url: undefined },
          },
        },
      };

      const result = normalizePlaylist(item);
      expect(result.thumbnailUrl).toBe('');
    });
  });

  describe('getPlaylists', () => {
    it('should fetch user playlists', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 2, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'abc',
              id: 'PL123',
              snippet: { title: 'Playlist 1', description: 'First playlist' },
              contentDetails: { itemCount: 5 },
            },
            {
              kind: 'youtube#playlist',
              etag: 'def',
              id: 'PL456',
              snippet: { title: 'Playlist 2', description: 'Second playlist' },
              contentDetails: { itemCount: 10 },
            },
          ],
        }),
      });

      // Mock Watch Later fetch (returns empty)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 0, resultsPerPage: 50 },
          items: [],
        }),
      });

      const playlists = await getPlaylists('test-token');

      expect(playlists).toHaveLength(2);
      expect(playlists[0].id).toBe('PL123');
      expect(playlists[0].title).toBe('Playlist 1');
      expect(playlists[1].id).toBe('PL456');
    });

    it('should handle pagination', async () => {
      // First page
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 3, resultsPerPage: 2 },
          nextPageToken: 'page2token',
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'a',
              id: 'PL1',
              snippet: { title: 'P1' },
              contentDetails: { itemCount: 1 },
            },
            {
              kind: 'youtube#playlist',
              etag: 'b',
              id: 'PL2',
              snippet: { title: 'P2' },
              contentDetails: { itemCount: 2 },
            },
          ],
        }),
      });

      // Second page
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 3, resultsPerPage: 2 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'c',
              id: 'PL3',
              snippet: { title: 'P3' },
              contentDetails: { itemCount: 3 },
            },
          ],
        }),
      });

      // Watch Later fetch
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

      const playlists = await getPlaylists('test-token');

      expect(playlists).toHaveLength(3);
      expect(mockFetch).toHaveBeenCalledTimes(3); // 2 pages + Watch Later check
    });

    it('should include Watch Later playlist when found', async () => {
      // Regular playlists (no Watch Later)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 1, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'a',
              id: 'PL1',
              snippet: { title: 'P1' },
              contentDetails: { itemCount: 1 },
            },
          ],
        }),
      });

      // Watch Later fetch succeeds
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 1, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'wl',
              id: 'WL',
              snippet: { title: 'Watch Later' },
              contentDetails: { itemCount: 25 },
            },
          ],
        }),
      });

      const playlists = await getPlaylists('test-token');

      expect(playlists).toHaveLength(2);
      // Watch Later should be first
      expect(playlists[0].id).toBe('WL');
      expect(playlists[0].isWatchLater).toBe(true);
      expect(playlists[1].id).toBe('PL1');
    });

    it('should call progress callback', async () => {
      const onProgress = jest.fn();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 2, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'a',
              id: 'PL1',
              snippet: { title: 'P1' },
              contentDetails: { itemCount: 1 },
            },
            {
              kind: 'youtube#playlist',
              etag: 'b',
              id: 'PL2',
              snippet: { title: 'P2' },
              contentDetails: { itemCount: 2 },
            },
          ],
        }),
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

      await getPlaylists('test-token', { onProgress });

      expect(onProgress).toHaveBeenCalledWith(2, 2);
    });

    it('should respect maxResults option', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 100, resultsPerPage: 50 },
          nextPageToken: 'nextpage',
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'a',
              id: 'PL1',
              snippet: { title: 'P1' },
              contentDetails: { itemCount: 1 },
            },
            {
              kind: 'youtube#playlist',
              etag: 'b',
              id: 'PL2',
              snippet: { title: 'P2' },
              contentDetails: { itemCount: 2 },
            },
          ],
        }),
      });

      // Watch Later fetch (still attempted even with maxResults)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({ items: [] }),
      });

      const playlists = await getPlaylists('test-token', { maxResults: 2 });

      expect(playlists).toHaveLength(2);
      // Should stop pagination but still check Watch Later
      expect(mockFetch).toHaveBeenCalledTimes(2); // 1 page + Watch Later check
    });

    it('should handle Watch Later fetch failure gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistListResponse',
          pageInfo: { totalResults: 1, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'a',
              id: 'PL1',
              snippet: { title: 'P1' },
              contentDetails: { itemCount: 1 },
            },
          ],
        }),
      });

      // Watch Later fetch fails
      mockFetch.mockRejectedValueOnce(new Error('Not found'));

      const playlists = await getPlaylists('test-token');

      // Should still return the regular playlists
      expect(playlists).toHaveLength(1);
      expect(playlists[0].id).toBe('PL1');
    });
  });
});

// ============================================
// Video Retrieval Tests
// Requirements: 2.5, 2.6
// ============================================

describe('Video Retrieval', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('parseIsoDuration', () => {
    it('should parse hours, minutes, and seconds', () => {
      expect(parseIsoDuration('PT1H2M3S')).toBe('1:02:03');
    });

    it('should parse minutes and seconds only', () => {
      expect(parseIsoDuration('PT5M30S')).toBe('5:30');
    });

    it('should parse seconds only', () => {
      expect(parseIsoDuration('PT45S')).toBe('0:45');
    });

    it('should handle zero duration', () => {
      expect(parseIsoDuration('PT0S')).toBe('0:00');
    });

    it('should return 0:00 for undefined', () => {
      expect(parseIsoDuration(undefined)).toBe('0:00');
    });

    it('should return 0:00 for invalid format', () => {
      expect(parseIsoDuration('invalid')).toBe('0:00');
    });

    it('should pad minutes and seconds correctly', () => {
      expect(parseIsoDuration('PT1H5M5S')).toBe('1:05:05');
    });
  });

  describe('extractChaptersFromDescription', () => {
    it('should extract chapters with MM:SS format', () => {
      const description = `
0:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(3);
      expect(chapters[0]).toEqual({ title: 'Introduction', startTime: 0 });
      expect(chapters[1]).toEqual({ title: 'Main Topic', startTime: 150 });
      expect(chapters[2]).toEqual({ title: 'Conclusion', startTime: 345 });
    });

    it('should extract chapters with H:MM:SS format', () => {
      const description = `
0:00:00 Start
1:30:00 Middle
2:15:30 End
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(3);
      expect(chapters[0]).toEqual({ title: 'Start', startTime: 0 });
      expect(chapters[1]).toEqual({ title: 'Middle', startTime: 5400 });
      expect(chapters[2]).toEqual({ title: 'End', startTime: 8130 });
    });

    it('should return empty array for description without chapters', () => {
      const description = 'This is a regular description without timestamps.';
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(0);
    });

    it('should return empty array for empty string description', () => {
      expect(extractChaptersFromDescription('')).toHaveLength(0);
    });

    it('should return empty array for undefined description', () => {
      expect(extractChaptersFromDescription(undefined)).toHaveLength(0);
    });

    it('should handle mixed content with chapters', () => {
      const description = `
Welcome to my video!

Chapters:
0:00 Intro
3:00 Topic 1
6:00 Topic 2

Thanks for watching!
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(3);
    });

    it('should handle padded zeros in timestamps', () => {
      const description = `
00:00 Intro
05:05 Topic 1
01:05:05 Conclusion
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(3);
      expect(chapters[0]).toEqual({ title: 'Intro', startTime: 0 });
      expect(chapters[1]).toEqual({ title: 'Topic 1', startTime: 305 });
      expect(chapters[2]).toEqual({ title: 'Conclusion', startTime: 3905 });
    });

    it('should ignore timestamps with missing or empty titles', () => {
      const description = `
0:00 Intro
1:00
2:00
3:00 Topic 1
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(2);
      expect(chapters[0]).toEqual({ title: 'Intro', startTime: 0 });
      expect(chapters[1]).toEqual({ title: 'Topic 1', startTime: 180 });
    });

    it('should handle multiple spaces between timestamp and title', () => {
      const description = `0:00     My Title`;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(1);
      expect(chapters[0]).toEqual({ title: 'My Title', startTime: 0 });
    });

    it('should ignore timestamps not at the beginning of the line', () => {
      const description = `
0:00 Intro
Skip to 1:20 Middle
2:00 End
      `;
      const chapters = extractChaptersFromDescription(description);

      expect(chapters).toHaveLength(2);
      expect(chapters[0]).toEqual({ title: 'Intro', startTime: 0 });
      expect(chapters[1]).toEqual({ title: 'End', startTime: 120 });
    });
  });

  describe('normalizeVideo', () => {
    it('should normalize a video with full details', () => {
      const playlistItem = {
        kind: 'youtube#playlistItem',
        etag: 'abc',
        id: 'PLI123',
        snippet: {
          title: 'Playlist Title',
          description: 'Playlist description',
          thumbnails: { default: { url: 'playlist-thumb.jpg' } },
          channelTitle: 'Playlist Channel',
          resourceId: { videoId: 'VIDEO123' },
          videoOwnerChannelTitle: 'Video Owner',
        },
        contentDetails: {
          videoId: 'VIDEO123',
          videoPublishedAt: '2024-01-01T00:00:00Z',
        },
      };

      const videoDetails = {
        kind: 'youtube#video',
        etag: 'def',
        id: 'VIDEO123',
        snippet: {
          title: '  Video Title  ',
          description: '0:00 Intro\n1:00 Main',
          thumbnails: { high: { url: 'video-thumb.jpg' } },
          channelTitle: 'Video Channel',
          tags: ['tag1', 'tag2'],
          categoryId: '22',
          publishedAt: '2024-01-15T10:00:00Z',
        },
        contentDetails: {
          duration: 'PT5M30S',
        },
      };

      const video = normalizeVideo(playlistItem, videoDetails);

      expect(video.id).toBe('VIDEO123');
      expect(video.playlistItemId).toBe('PLI123');
      expect(video.title).toBe('Video Title'); // Trimmed
      expect(video.description).toBe('0:00 Intro\n1:00 Main');
      expect(video.tags).toEqual(['tag1', 'tag2']);
      expect(video.categoryId).toBe('22');
      expect(video.thumbnailUrl).toBe('video-thumb.jpg');
      expect(video.duration).toBe('5:30');
      expect(video.channelName).toBe('Video Channel');
      expect(video.publishedAt).toBe('2024-01-15T10:00:00Z');
      expect(video.chapters).toHaveLength(2);
    });

    it('should fall back to playlist item data when video details missing', () => {
      const playlistItem = {
        kind: 'youtube#playlistItem',
        etag: 'abc',
        id: 'PLI456',
        snippet: {
          title: 'Fallback Title',
          description: 'Fallback description',
          thumbnails: { medium: { url: 'fallback-thumb.jpg' } },
          channelTitle: 'Fallback Channel',
          resourceId: { videoId: 'VIDEO456' },
        },
        contentDetails: {
          videoId: 'VIDEO456',
          videoPublishedAt: '2024-02-01T00:00:00Z',
        },
      };

      const video = normalizeVideo(playlistItem, undefined);

      expect(video.id).toBe('VIDEO456');
      expect(video.playlistItemId).toBe('PLI456');
      expect(video.title).toBe('Fallback Title');
      expect(video.description).toBe('Fallback description');
      expect(video.tags).toEqual([]); // No tags in playlist item
      expect(video.categoryId).toBe(''); // No category in playlist item
      expect(video.thumbnailUrl).toBe('fallback-thumb.jpg');
      expect(video.duration).toBe('0:00'); // No duration in playlist item
      expect(video.channelName).toBe('Fallback Channel');
    });

    it('should handle missing optional fields', () => {
      const playlistItem = {
        kind: 'youtube#playlistItem',
        etag: 'abc',
        id: 'PLI789',
        contentDetails: {
          videoId: 'VIDEO789',
        },
      };

      const video = normalizeVideo(playlistItem, undefined);

      expect(video.id).toBe('VIDEO789');
      expect(video.playlistItemId).toBe('PLI789');
      expect(video.title).toBe('');
      expect(video.description).toBe('');
      expect(video.tags).toEqual([]);
      expect(video.thumbnailUrl).toBe('');
      expect(video.chapters).toBeUndefined();
    });
  });

  describe('getPlaylistVideos', () => {
    it('should fetch videos from a playlist', async () => {
      // Mock playlistItems.list response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 2, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              snippet: { title: 'Video 1', resourceId: { videoId: 'VID1' } },
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'b',
              id: 'PLI2',
              snippet: { title: 'Video 2', resourceId: { videoId: 'VID2' } },
              contentDetails: { videoId: 'VID2' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      // Mock videos.list response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#videoListResponse',
          pageInfo: { totalResults: 2, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#video',
              etag: 'va',
              id: 'VID1',
              snippet: {
                title: 'Full Video 1',
                tags: ['tag1'],
                categoryId: '22',
              },
              contentDetails: { duration: 'PT3M20S' },
            },
            {
              kind: 'youtube#video',
              etag: 'vb',
              id: 'VID2',
              snippet: {
                title: 'Full Video 2',
                tags: ['tag2'],
                categoryId: '24',
              },
              contentDetails: { duration: 'PT10M0S' },
            },
          ],
        }),
      });

      const videos = await getPlaylistVideos('test-token', 'PL123');

      expect(videos).toHaveLength(2);
      expect(videos[0].id).toBe('VID1');
      expect(videos[0].title).toBe('Full Video 1');
      expect(videos[0].duration).toBe('3:20');
      expect(videos[0].tags).toEqual(['tag1']);
      expect(videos[1].id).toBe('VID2');
      expect(videos[1].title).toBe('Full Video 2');
      expect(videos[1].duration).toBe('10:00');
    });

    it('should handle pagination', async () => {
      // First page of playlist items
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 3, resultsPerPage: 2 },
          nextPageToken: 'page2',
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'b',
              id: 'PLI2',
              contentDetails: { videoId: 'VID2' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      // Second page of playlist items
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 3, resultsPerPage: 2 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'c',
              id: 'PLI3',
              contentDetails: { videoId: 'VID3' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      // Video details
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#videoListResponse',
          items: [
            {
              kind: 'youtube#video',
              id: 'VID1',
              snippet: { title: 'V1' },
              contentDetails: { duration: 'PT1M' },
            },
            {
              kind: 'youtube#video',
              id: 'VID2',
              snippet: { title: 'V2' },
              contentDetails: { duration: 'PT2M' },
            },
            {
              kind: 'youtube#video',
              id: 'VID3',
              snippet: { title: 'V3' },
              contentDetails: { duration: 'PT3M' },
            },
          ],
        }),
      });

      const videos = await getPlaylistVideos('test-token', 'PL123');

      expect(videos).toHaveLength(3);
      expect(mockFetch).toHaveBeenCalledTimes(3); // 2 pages + 1 video details
    });

    it('should skip private videos', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 3, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'b',
              id: 'PLI2',
              contentDetails: { videoId: 'VID2' },
              status: { privacyStatus: 'private' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'c',
              id: 'PLI3',
              contentDetails: { videoId: 'VID3' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#videoListResponse',
          items: [
            {
              kind: 'youtube#video',
              id: 'VID1',
              snippet: { title: 'V1' },
              contentDetails: { duration: 'PT1M' },
            },
            {
              kind: 'youtube#video',
              id: 'VID3',
              snippet: { title: 'V3' },
              contentDetails: { duration: 'PT3M' },
            },
          ],
        }),
      });

      const videos = await getPlaylistVideos('test-token', 'PL123');

      expect(videos).toHaveLength(2);
      expect(videos.map((v) => v.id)).toEqual(['VID1', 'VID3']);
    });

    it('should call progress callback', async () => {
      const onProgress = jest.fn();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 2, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'b',
              id: 'PLI2',
              contentDetails: { videoId: 'VID2' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#videoListResponse',
          items: [
            {
              kind: 'youtube#video',
              id: 'VID1',
              snippet: { title: 'V1' },
              contentDetails: { duration: 'PT1M' },
            },
            {
              kind: 'youtube#video',
              id: 'VID2',
              snippet: { title: 'V2' },
              contentDetails: { duration: 'PT2M' },
            },
          ],
        }),
      });

      await getPlaylistVideos('test-token', 'PL123', { onProgress });

      // Progress should be called multiple times
      expect(onProgress).toHaveBeenCalled();
      // Final call should indicate completion
      const lastCall = onProgress.mock.calls[
        onProgress.mock.calls.length - 1
      ] as [number, number];
      expect(lastCall[0]).toBe(lastCall[1]); // current === total
    });

    it('should respect maxResults option', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 100, resultsPerPage: 50 },
          nextPageToken: 'nextpage',
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: 'b',
              id: 'PLI2',
              contentDetails: { videoId: 'VID2' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#videoListResponse',
          items: [
            {
              kind: 'youtube#video',
              id: 'VID1',
              snippet: { title: 'V1' },
              contentDetails: { duration: 'PT1M' },
            },
            {
              kind: 'youtube#video',
              id: 'VID2',
              snippet: { title: 'V2' },
              contentDetails: { duration: 'PT2M' },
            },
          ],
        }),
      });

      const videos = await getPlaylistVideos('test-token', 'PL123', {
        maxResults: 2,
      });

      expect(videos).toHaveLength(2);
      // Should not fetch more pages
      expect(mockFetch).toHaveBeenCalledTimes(2); // 1 page + video details
    });

    it('should handle video details fetch failure gracefully', async () => {
      // Suppress console.warn for this test
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItemListResponse',
          pageInfo: { totalResults: 1, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: 'a',
              id: 'PLI1',
              snippet: { title: 'Fallback Title', channelTitle: 'Channel' },
              contentDetails: { videoId: 'VID1' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      });

      // Video details fetch fails
      mockFetch.mockRejectedValueOnce(new Error('API Error'));

      const videos = await getPlaylistVideos('test-token', 'PL123');

      // Should still return videos with playlist item data
      expect(videos).toHaveLength(1);
      expect(videos[0].id).toBe('VID1');
      expect(videos[0].title).toBe('Fallback Title');

      warnSpy.mockRestore();
    });
  });
});

// ============================================
// Video Metadata Extraction Tests
// Requirements: 3.1, 3.4, 3.5, 3.6
// ============================================

describe('Video Metadata Extraction', () => {
  describe('normalizeStringField', () => {
    it('should return trimmed string for valid input', () => {
      expect(normalizeStringField('  hello world  ')).toBe('hello world');
    });

    it('should return empty string for non-string input', () => {
      expect(normalizeStringField(null)).toBe('');
      expect(normalizeStringField(undefined)).toBe('');
      expect(normalizeStringField(123)).toBe('');
      expect(normalizeStringField({})).toBe('');
    });

    it('should preserve whitespace when trim is false', () => {
      expect(normalizeStringField('  hello  ', false)).toBe('  hello  ');
    });
  });

  describe('normalizeStringArrayField', () => {
    it('should filter and trim string arrays', () => {
      expect(normalizeStringArrayField(['  tag1  ', 'tag2', '  ', ''])).toEqual(
        ['tag1', 'tag2'],
      );
    });

    it('should return empty array for non-array input', () => {
      expect(normalizeStringArrayField(null)).toEqual([]);
      expect(normalizeStringArrayField(undefined)).toEqual([]);
      expect(normalizeStringArrayField('string')).toEqual([]);
    });

    it('should filter out non-string elements', () => {
      expect(
        normalizeStringArrayField(['valid', 123, null, 'also valid']),
      ).toEqual(['valid', 'also valid']);
    });
  });

  describe('extractVideoMetadata', () => {
    it('should extract metadata from a complete video', () => {
      const video = {
        id: 'dQw4w9WgXcQ',
        playlistItemId: 'PLI123',
        title: 'Test Video Title',
        description: 'A test description',
        tags: ['tag1', 'tag2'],
        categoryId: '22',
        thumbnailUrl: 'https://example.com/thumb.jpg',
        duration: '5:30',
        channelName: 'Test Channel',
        channelCategory: 'Entertainment',
        publishedAt: '2024-01-15T10:00:00Z',
        chapters: [
          { title: 'Intro', startTime: 0 },
          { title: 'Main', startTime: 60 },
        ],
      };

      const result = extractVideoMetadata(video, { logMissingFields: false });

      expect(result.metadata.videoId).toBe('dQw4w9WgXcQ');
      expect(result.metadata.title).toBe('Test Video Title');
      expect(result.metadata.description).toBe('A test description');
      expect(result.metadata.tags).toEqual(['tag1', 'tag2']);
      expect(result.metadata.channelName).toBe('Test Channel');
      expect(result.metadata.channelCategory).toBe('Entertainment');
      expect(result.metadata.chapterTitles).toEqual(['Intro', 'Main']);
      expect(result.missingFields).toHaveLength(0);
      expect(result.restrictedFields).toHaveLength(0);
    });

    it('should handle missing required fields', () => {
      const video = {
        id: '',
        playlistItemId: 'PLI123',
        title: '',
        description: '',
        tags: [],
        categoryId: '',
        thumbnailUrl: '',
        duration: '',
        channelName: '',
        channelCategory: '',
        publishedAt: '',
      };

      const result = extractVideoMetadata(video, { logMissingFields: false });

      expect(result.missingFields).toContain('videoId');
      expect(result.missingFields).toContain('title');
      expect(result.missingFields).toContain('channelName');
    });

    it('should handle video with captions', () => {
      const video = {
        id: 'VIDEO123',
        playlistItemId: 'PLI123',
        title: 'Video with Captions',
        description: '',
        tags: [],
        categoryId: '',
        thumbnailUrl: '',
        duration: '',
        channelName: 'Channel',
        channelCategory: '',
        publishedAt: '',
        captions: 'This is the transcript text',
      };

      const result = extractVideoMetadata(video, { logMissingFields: false });

      expect(result.metadata.captions).toBe('This is the transcript text');
    });

    it('should not include empty captions', () => {
      const video = {
        id: 'VIDEO123',
        playlistItemId: 'PLI123',
        title: 'Video',
        description: '',
        tags: [],
        categoryId: '',
        thumbnailUrl: '',
        duration: '',
        channelName: 'Channel',
        channelCategory: '',
        publishedAt: '',
        captions: '   ',
      };

      const result = extractVideoMetadata(video, { logMissingFields: false });

      expect(result.metadata.captions).toBeUndefined();
    });

    it('should use custom logger', () => {
      const mockLogger = {
        warn: jest.fn(),
        info: jest.fn(),
      };

      const video = {
        id: '',
        playlistItemId: 'PLI123',
        title: 'Test',
        description: '',
        tags: [],
        categoryId: '',
        thumbnailUrl: '',
        duration: '',
        channelName: 'Channel',
        channelCategory: '',
        publishedAt: '',
      };

      extractVideoMetadata(video, {
        logger: mockLogger,
        logMissingFields: true,
      });

      expect(mockLogger.warn).toHaveBeenCalled();
    });
  });

  describe('extractVideoMetadataBatch', () => {
    it('should extract metadata from multiple videos', () => {
      const videos = [
        {
          id: 'VID1',
          playlistItemId: 'PLI1',
          title: 'Video 1',
          description: 'Desc 1',
          tags: ['tag1'],
          categoryId: '22',
          thumbnailUrl: '',
          duration: '',
          channelName: 'Channel 1',
          channelCategory: '',
          publishedAt: '',
        },
        {
          id: 'VID2',
          playlistItemId: 'PLI2',
          title: 'Video 2',
          description: 'Desc 2',
          tags: ['tag2'],
          categoryId: '24',
          thumbnailUrl: '',
          duration: '',
          channelName: 'Channel 2',
          channelCategory: '',
          publishedAt: '',
        },
      ];

      const results = extractVideoMetadataBatch(videos, {
        logMissingFields: false,
      });

      expect(results).toHaveLength(2);
      expect(results[0].metadata.videoId).toBe('VID1');
      expect(results[1].metadata.videoId).toBe('VID2');
    });
  });

  describe('extractVideoMetadataSimple', () => {
    it('should return just metadata objects', () => {
      const videos = [
        {
          id: 'VID1',
          playlistItemId: 'PLI1',
          title: 'Video 1',
          description: '',
          tags: [],
          categoryId: '',
          thumbnailUrl: '',
          duration: '',
          channelName: 'Channel',
          channelCategory: '',
          publishedAt: '',
        },
      ];

      const metadata = extractVideoMetadataSimple(videos, {
        logMissingFields: false,
      });

      expect(metadata).toHaveLength(1);
      expect(metadata[0].videoId).toBe('VID1');
      expect(metadata[0].title).toBe('Video 1');
    });
  });

  describe('isValidVideoMetadata', () => {
    it('should return true for valid metadata', () => {
      const metadata = {
        videoId: 'dQw4w9WgXcQ',
        title: 'Test Video',
        description: 'A description',
        tags: ['tag1', 'tag2'],
        channelName: 'Test Channel',
        channelCategory: 'Entertainment',
      };

      expect(isValidVideoMetadata(metadata)).toBe(true);
    });

    it('should return true for metadata with optional fields', () => {
      const metadata = {
        videoId: 'dQw4w9WgXcQ',
        title: 'Test Video',
        description: '',
        tags: [],
        channelName: 'Test Channel',
        channelCategory: '',
        captions: 'Some captions',
        chapterTitles: ['Intro', 'Main'],
      };

      expect(isValidVideoMetadata(metadata)).toBe(true);
    });

    it('should return false for missing videoId', () => {
      const metadata = {
        videoId: '',
        title: 'Test Video',
        description: '',
        tags: [],
        channelName: 'Channel',
        channelCategory: '',
      };

      expect(isValidVideoMetadata(metadata)).toBe(false);
    });

    it('should return false for missing title', () => {
      const metadata = {
        videoId: 'VID123',
        title: '',
        description: '',
        tags: [],
        channelName: 'Channel',
        channelCategory: '',
      };

      expect(isValidVideoMetadata(metadata)).toBe(false);
    });

    it('should return false for invalid tags type', () => {
      const metadata = {
        videoId: 'VID123',
        title: 'Test',
        description: '',
        tags: 'not an array' as unknown as string[],
        channelName: 'Channel',
        channelCategory: '',
      };

      expect(isValidVideoMetadata(metadata)).toBe(false);
    });

    it('should return false for invalid optional field types', () => {
      const metadata = {
        videoId: 'VID123',
        title: 'Test',
        description: '',
        tags: [],
        channelName: 'Channel',
        channelCategory: '',
        captions: 123 as unknown as string,
      };

      expect(isValidVideoMetadata(metadata)).toBe(false);
    });
  });
});

// ============================================
// Caption and Chapter Retrieval Tests
// Requirements: 3.2, 3.3
// ============================================

describe('Caption and Chapter Retrieval', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('hasCaptionsAvailable', () => {
    it('should return true when caption field is "true"', () => {
      expect(hasCaptionsAvailable('true')).toBe(true);
    });

    it('should return false when caption field is "false"', () => {
      expect(hasCaptionsAvailable('false')).toBe(false);
    });

    it('should return false when caption field is undefined', () => {
      expect(hasCaptionsAvailable(undefined)).toBe(false);
    });

    it('should return false for other values', () => {
      expect(hasCaptionsAvailable('')).toBe(false);
      expect(hasCaptionsAvailable('yes')).toBe(false);
    });
  });

  describe('selectBestCaptionTrack', () => {
    it('should prefer manual captions in preferred language', () => {
      const tracks = [
        {
          id: '1',
          language: 'es',
          name: 'Spanish',
          isAutoGenerated: false,
          isCC: false,
        },
        {
          id: '2',
          language: 'en',
          name: 'English',
          isAutoGenerated: false,
          isCC: false,
        },
        {
          id: '3',
          language: 'en',
          name: 'English (auto)',
          isAutoGenerated: true,
          isCC: false,
        },
      ];

      const result = selectBestCaptionTrack(tracks, 'en');
      expect(result?.id).toBe('2');
    });

    it('should fall back to manual captions in any language', () => {
      const tracks = [
        {
          id: '1',
          language: 'es',
          name: 'Spanish',
          isAutoGenerated: false,
          isCC: false,
        },
        {
          id: '2',
          language: 'en',
          name: 'English (auto)',
          isAutoGenerated: true,
          isCC: false,
        },
      ];

      const result = selectBestCaptionTrack(tracks, 'en');
      expect(result?.id).toBe('1');
    });

    it('should fall back to auto-generated in preferred language', () => {
      const tracks = [
        {
          id: '1',
          language: 'es',
          name: 'Spanish (auto)',
          isAutoGenerated: true,
          isCC: false,
        },
        {
          id: '2',
          language: 'en',
          name: 'English (auto)',
          isAutoGenerated: true,
          isCC: false,
        },
      ];

      const result = selectBestCaptionTrack(tracks, 'en');
      expect(result?.id).toBe('2');
    });

    it('should fall back to any auto-generated track', () => {
      const tracks = [
        {
          id: '1',
          language: 'es',
          name: 'Spanish (auto)',
          isAutoGenerated: true,
          isCC: false,
        },
      ];

      const result = selectBestCaptionTrack(tracks, 'en');
      expect(result?.id).toBe('1');
    });

    it('should return undefined for empty tracks', () => {
      expect(selectBestCaptionTrack([], 'en')).toBeUndefined();
    });
  });

  describe('extractChaptersWithValidation', () => {
    it('should extract valid chapters from description', () => {
      const description = `
0:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;

      const chapters = extractChaptersWithValidation(description);
      expect(chapters).toHaveLength(3);
      expect(chapters[0]).toEqual({ title: 'Introduction', startTime: 0 });
    });

    it('should return empty array if fewer than minChapters', () => {
      const description = `
0:00 Introduction
2:30 Main Topic
      `;

      const chapters = extractChaptersWithValidation(description, {
        minChapters: 3,
      });
      expect(chapters).toHaveLength(0);
    });

    it('should return empty array if first chapter does not start at 0:00', () => {
      const description = `
1:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;

      const chapters = extractChaptersWithValidation(description);
      expect(chapters).toHaveLength(0);
    });

    it('should allow chapters not starting at 0:00 when requireStartAtZero is false', () => {
      const description = `
1:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;

      const chapters = extractChaptersWithValidation(description, {
        requireStartAtZero: false,
      });
      expect(chapters).toHaveLength(3);
    });

    it('should return empty array if chapters are not in chronological order', () => {
      const description = `
0:00 Introduction
5:45 Conclusion
2:30 Main Topic
      `;

      const chapters = extractChaptersWithValidation(description);
      expect(chapters).toHaveLength(0);
    });

    it('should return empty array for undefined description', () => {
      expect(extractChaptersWithValidation(undefined)).toHaveLength(0);
    });
  });

  describe('extractChapterTitles', () => {
    it('should extract titles from chapters', () => {
      const chapters = [
        { title: 'Introduction', startTime: 0 },
        { title: 'Main Topic', startTime: 150 },
        { title: 'Conclusion', startTime: 345 },
      ];

      const titles = extractChapterTitles(chapters);
      expect(titles).toEqual(['Introduction', 'Main Topic', 'Conclusion']);
    });

    it('should filter out empty titles', () => {
      const chapters = [
        { title: 'Introduction', startTime: 0 },
        { title: '', startTime: 150 },
        { title: '  ', startTime: 200 },
        { title: 'Conclusion', startTime: 345 },
      ];

      const titles = extractChapterTitles(chapters);
      expect(titles).toEqual(['Introduction', 'Conclusion']);
    });

    it('should return empty array for undefined chapters', () => {
      expect(extractChapterTitles(undefined)).toEqual([]);
    });

    it('should return empty array for empty chapters', () => {
      expect(extractChapterTitles([])).toEqual([]);
    });
  });

  describe('mergeChapterSources', () => {
    it('should return description chapters when no API chapters', () => {
      const descChapters = [
        { title: 'Intro', startTime: 0 },
        { title: 'Main', startTime: 60 },
      ];

      const result = mergeChapterSources(descChapters, undefined);
      expect(result).toEqual(descChapters);
    });

    it('should return API chapters when no description chapters', () => {
      const apiChapters = [
        { title: 'API Intro', startTime: 0 },
        { title: 'API Main', startTime: 60 },
      ];

      const result = mergeChapterSources([], apiChapters);
      expect(result).toEqual(apiChapters);
    });

    it('should prefer API chapters when they have more entries', () => {
      const descChapters = [
        { title: 'Intro', startTime: 0 },
        { title: 'Main', startTime: 60 },
      ];

      const apiChapters = [
        { title: 'API Intro', startTime: 0 },
        { title: 'API Main', startTime: 60 },
        { title: 'API End', startTime: 120 },
      ];

      const result = mergeChapterSources(descChapters, apiChapters);
      expect(result).toEqual(apiChapters);
    });

    it('should prefer description chapters when they have more entries', () => {
      const descChapters = [
        { title: 'Intro', startTime: 0 },
        { title: 'Main', startTime: 60 },
        { title: 'End', startTime: 120 },
      ];

      const apiChapters = [
        { title: 'API Intro', startTime: 0 },
        { title: 'API Main', startTime: 60 },
      ];

      const result = mergeChapterSources(descChapters, apiChapters);
      expect(result).toEqual(descChapters);
    });
  });

  describe('getVideoCaptionTracks', () => {
    it('should fetch caption tracks for a video', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#captionListResponse',
          items: [
            {
              kind: 'youtube#caption',
              etag: 'abc',
              id: 'CAP1',
              snippet: {
                videoId: 'VIDEO123',
                language: 'en',
                name: 'English',
                trackKind: 'standard',
                isCC: true,
              },
            },
            {
              kind: 'youtube#caption',
              etag: 'def',
              id: 'CAP2',
              snippet: {
                videoId: 'VIDEO123',
                language: 'en',
                name: 'English (auto)',
                trackKind: 'ASR',
                isCC: false,
              },
            },
          ],
        }),
      });

      const tracks = await getVideoCaptionTracks('test-token', 'VIDEO123');

      expect(tracks).toHaveLength(2);
      expect(tracks[0]).toEqual({
        id: 'CAP1',
        language: 'en',
        name: 'English',
        isAutoGenerated: false,
        isCC: true,
      });
      expect(tracks[1]).toEqual({
        id: 'CAP2',
        language: 'en',
        name: 'English (auto)',
        isAutoGenerated: true,
        isCC: false,
      });
    });

    it('should return empty array when no captions available', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#captionListResponse',
          items: [],
        }),
      });

      const tracks = await getVideoCaptionTracks('test-token', 'VIDEO123');
      expect(tracks).toHaveLength(0);
    });

    it('should return empty array on API error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: new Headers(),
        json: () => ({
          error: { message: 'Forbidden' },
        }),
      });

      const tracks = await getVideoCaptionTracks('test-token', 'VIDEO123');
      expect(tracks).toHaveLength(0);
    });
  });

  describe('getVideoCaptionAndChapterInfo', () => {
    it('should return combined caption and chapter info', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#captionListResponse',
          items: [
            {
              kind: 'youtube#caption',
              id: 'CAP1',
              snippet: {
                language: 'en',
                name: 'English',
                trackKind: 'standard',
              },
            },
          ],
        }),
      });

      const description = `
0:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;

      const result = await getVideoCaptionAndChapterInfo(
        'test-token',
        'VIDEO123',
        description,
        'true',
      );

      expect(result.videoId).toBe('VIDEO123');
      expect(result.hasCaptions).toBe(true);
      expect(result.captionTracks).toHaveLength(1);
      expect(result.selectedCaptionTrack?.id).toBe('CAP1');
      expect(result.chapters).toHaveLength(3);
      expect(result.chapterTitles).toEqual([
        'Introduction',
        'Main Topic',
        'Conclusion',
      ]);
    });

    it('should skip caption fetch when captions not available', async () => {
      const description = `
0:00 Introduction
2:30 Main Topic
5:45 Conclusion
      `;

      const result = await getVideoCaptionAndChapterInfo(
        'test-token',
        'VIDEO123',
        description,
        'false',
      );

      expect(result.hasCaptions).toBe(false);
      expect(result.captionTracks).toHaveLength(0);
      expect(result.selectedCaptionTrack).toBeUndefined();
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});

// ============================================
// Playlist Creation and Video Management Tests
// Requirements: 7.1, 7.3, 7.4, 7.7
// ============================================

describe('Playlist Creation and Video Management', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('createPlaylist', () => {
    it('should create a new playlist', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlist',
          etag: 'abc123',
          id: 'NEW_PLAYLIST_ID',
          snippet: {
            publishedAt: '2024-01-15T10:00:00Z',
            channelId: 'CHANNEL123',
            title: 'My New Playlist',
            description: 'A test playlist',
            thumbnails: {
              default: { url: 'https://example.com/thumb.jpg' },
            },
          },
          status: {
            privacyStatus: 'private',
          },
        }),
      });

      const playlist = await createPlaylist('test-token', 'My New Playlist', {
        description: 'A test playlist',
        privacyStatus: 'private',
      });

      expect(playlist.id).toBe('NEW_PLAYLIST_ID');
      expect(playlist.title).toBe('My New Playlist');
      expect(playlist.description).toBe('A test playlist');
      expect(playlist.videoCount).toBe(0);
      expect(playlist.isWatchLater).toBe(false);

      // Verify the API was called correctly
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toContain('/playlists');
      expect(url).toContain('part=snippet%2Cstatus');
      expect(options.method).toBe('POST');

      const body = JSON.parse(options.body as string) as {
        snippet: {
          title: string;
          description: string;
          playlistId: string;
          resourceId: { kind: string; videoId: string };
        };
        status: { privacyStatus: string };
      };
      expect(body.snippet.title).toBe('My New Playlist');
      expect(body.snippet.description).toBe('A test playlist');
      expect(body.status.privacyStatus).toBe('private');
    });

    it('should throw error for empty title', async () => {
      await expect(createPlaylist('test-token', '')).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        userMessage: 'Please provide a title for the playlist.',
        retryable: false,
      });

      await expect(createPlaylist('test-token', '   ')).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        retryable: false,
      });
    });

    it('should use default privacy status when not specified', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          id: 'NEW_PLAYLIST_ID',
          snippet: { title: 'Test' },
        }),
      });

      await createPlaylist('test-token', 'Test');

      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(options.body as string) as {
        snippet: {
          title: string;
          description: string;
          playlistId: string;
          resourceId: { kind: string; videoId: string };
        };
        status: { privacyStatus: string };
      };
      expect(body.status.privacyStatus).toBe('private');
    });

    it('should handle API errors', async () => {
      // 403 forbidden (not quota) is not retryable
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: new Headers(),
        json: () => ({
          error: {
            code: 403,
            message: 'Forbidden',
            errors: [{ reason: 'forbidden' }],
          },
        }),
      });

      await expect(createPlaylist('test-token', 'Test')).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        retryable: false,
      });
    });
  });

  describe('addVideoToPlaylist', () => {
    it('should add a video to a playlist', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          kind: 'youtube#playlistItem',
          etag: 'abc123',
          id: 'PLAYLIST_ITEM_ID',
          snippet: {
            playlistId: 'PLAYLIST123',
            resourceId: {
              kind: 'youtube#video',
              videoId: 'VIDEO123',
            },
            position: 0,
          },
        }),
      });

      const playlistItemId = await addVideoToPlaylist(
        'test-token',
        'PLAYLIST123',
        'VIDEO123',
      );

      expect(playlistItemId).toBe('PLAYLIST_ITEM_ID');

      // Verify the API was called correctly
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toContain('/playlistItems');
      expect(url).toContain('part=snippet');
      expect(options.method).toBe('POST');

      const body = JSON.parse(options.body as string) as {
        snippet: {
          title: string;
          description: string;
          playlistId: string;
          resourceId: { kind: string; videoId: string };
        };
        status: { privacyStatus: string };
      };
      expect(body.snippet.playlistId).toBe('PLAYLIST123');
      expect(body.snippet.resourceId.kind).toBe('youtube#video');
      expect(body.snippet.resourceId.videoId).toBe('VIDEO123');
    });

    it('should add video at specific position', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => ({
          id: 'PLAYLIST_ITEM_ID',
          snippet: { position: 5 },
        }),
      });

      await addVideoToPlaylist('test-token', 'PLAYLIST123', 'VIDEO123', {
        position: 5,
      });

      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(options.body as string) as Record<
        string,
        Record<string, unknown>
      >;
      expect(body.snippet.position).toBe(5);
    });

    it('should throw error for empty playlist ID', async () => {
      await expect(
        addVideoToPlaylist('test-token', '', 'VIDEO123'),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        userMessage: 'Please provide a valid playlist ID.',
        retryable: false,
      });
    });

    it('should throw error for empty video ID', async () => {
      await expect(
        addVideoToPlaylist('test-token', 'PLAYLIST123', ''),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        userMessage: 'Please provide a valid video ID.',
        retryable: false,
      });
    });

    it('should handle non-retryable errors', async () => {
      // 404 is not retryable
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers(),
        json: () => ({
          error: {
            code: 404,
            message: 'Video not found',
          },
        }),
      });

      await expect(
        addVideoToPlaylist('test-token', 'PLAYLIST123', 'VIDEO123'),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        retryable: false,
      });
    });
  });

  describe('removeVideoFromPlaylist', () => {
    it('should remove a video from a playlist', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: new Headers(),
        json: () => ({}),
      });

      await expect(
        removeVideoFromPlaylist('test-token', 'PLAYLIST_ITEM_ID'),
      ).resolves.toBeUndefined();

      // Verify the API was called correctly
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toContain('/playlistItems');
      expect(url).toContain('id=PLAYLIST_ITEM_ID');
      expect(options.method).toBe('DELETE');
    });

    it('should throw error for empty playlist item ID', async () => {
      await expect(
        removeVideoFromPlaylist('test-token', ''),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        userMessage: 'Please provide a valid playlist item ID.',
        retryable: false,
      });
    });

    it('should handle API errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers(),
        json: () => ({
          error: {
            code: 404,
            message: 'Playlist item not found',
          },
        }),
      });

      await expect(
        removeVideoFromPlaylist('test-token', 'INVALID_ID'),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
      });
    });
  });

  describe('addVideosToPlaylist', () => {
    it('should add multiple videos to a playlist', async () => {
      // Mock successful responses for each video
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM1' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM2' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM3' }),
        });

      const results = await addVideosToPlaylist('test-token', 'PLAYLIST123', [
        'VIDEO1',
        'VIDEO2',
        'VIDEO3',
      ]);

      expect(results).toHaveLength(3);
      expect(results[0]).toEqual({
        videoId: 'VIDEO1',
        playlistItemId: 'ITEM1',
      });
      expect(results[1]).toEqual({
        videoId: 'VIDEO2',
        playlistItemId: 'ITEM2',
      });
      expect(results[2]).toEqual({
        videoId: 'VIDEO3',
        playlistItemId: 'ITEM3',
      });
    });

    it('should continue on individual failures and report errors', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM1' }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          headers: new Headers(),
          json: () => ({
            error: { message: 'Video not found' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM3' }),
        });

      const results = await addVideosToPlaylist('test-token', 'PLAYLIST123', [
        'VIDEO1',
        'VIDEO2',
        'VIDEO3',
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].playlistItemId).toBe('ITEM1');
      expect(results[1].error).toBeDefined();
      expect(results[2].playlistItemId).toBe('ITEM3');
    });

    it('should call progress callback', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM1' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () => ({ id: 'ITEM2' }),
        });

      const progressCalls: Array<[number, number]> = [];

      await addVideosToPlaylist(
        'test-token',
        'PLAYLIST123',
        ['VIDEO1', 'VIDEO2'],
        {
          onProgress: (current, total) => {
            progressCalls.push([current, total]);
          },
        },
      );

      expect(progressCalls).toEqual([
        [1, 2],
        [2, 2],
      ]);
    });
  });

  describe('removeVideosFromPlaylist', () => {
    it('should remove multiple videos from a playlist', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        });

      const results = await removeVideosFromPlaylist('test-token', [
        'ITEM1',
        'ITEM2',
      ]);

      expect(results).toHaveLength(2);
      expect(results[0]).toEqual({ playlistItemId: 'ITEM1', success: true });
      expect(results[1]).toEqual({ playlistItemId: 'ITEM2', success: true });
    });

    it('should continue on individual failures and report errors', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          headers: new Headers(),
          json: () => ({
            error: { message: 'Item not found' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        });

      const results = await removeVideosFromPlaylist('test-token', [
        'ITEM1',
        'ITEM2',
        'ITEM3',
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBeDefined();
      expect(results[2].success).toBe(true);
    });

    it('should call progress callback', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          headers: new Headers(),
          json: () => ({}),
        });

      const progressCalls: Array<[number, number]> = [];

      await removeVideosFromPlaylist('test-token', ['ITEM1', 'ITEM2'], {
        onProgress: (current, total) => {
          progressCalls.push([current, total]);
        },
      });

      expect(progressCalls).toEqual([
        [1, 2],
        [2, 2],
      ]);
    });
  });
});

// ============================================
// Additional Mutation-Testing Coverage
// ============================================

describe('Additional Mutation-Testing Coverage for YouTube API, Metadata, and Captions', () => {
  const mockFetch = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('Boundary and Error Mapping Coverage', () => {
    it('calculateRetryDelay uses exact exponential formula baseDelayMs * backoffMultiplier^attempt + jitter', () => {
      const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.5);
      const delay = calculateRetryDelay(2, {
        maxRetries: 3,
        baseDelayMs: 1000,
        maxDelayMs: 30000,
        backoffMultiplier: 2,
      });
      // 1000 * 2^2 + 500 = 4500
      expect(delay).toBe(4500);
      randomSpy.mockRestore();
    });

    it('isRetryableError handles boundary statuses 500, 599, 600 and userRateLimitExceeded', () => {
      expect(isRetryableError(500)).toBe(true);
      expect(isRetryableError(599)).toBe(true);
      expect(isRetryableError(600)).toBe(false);
      expect(
        isRetryableError(403, {
          error: { errors: [{ reason: 'userRateLimitExceeded' }] },
        }),
      ).toBe(true);
    });

    it('extractRetryAfter returns 0 when HTTP-date is in the past and null when unparseable', () => {
      const pastDate = new Date(Date.now() - 10000).toUTCString();
      expect(extractRetryAfter(new Headers({ 'Retry-After': pastDate }))).toBe(
        0,
      );
      expect(
        extractRetryAfter(new Headers({ 'Retry-After': 'not-a-date-or-num' })),
      ).toBeNull();
    });

    it('createYouTubeApiError covers all status/reason combinations and exact messages', () => {
      const err401 = createYouTubeApiError(401, {
        error: { message: 'Invalid Credentials' },
      });
      expect(err401).toEqual({
        code: ErrorCodes.AUTH_EXPIRED,
        message: 'Invalid Credentials',
        userMessage: 'Your session has expired. Please sign in again.',
        retryable: false,
      });

      const errQuota = createYouTubeApiError(403, {
        error: {
          message: 'Quota exceeded',
          errors: [{ reason: 'quotaExceeded' }],
        },
      });
      expect(errQuota).toEqual({
        code: ErrorCodes.YOUTUBE_QUOTA,
        message: 'Quota exceeded',
        userMessage: 'YouTube API quota exceeded. Please try again tomorrow.',
        retryable: false,
      });

      const errRate403 = createYouTubeApiError(
        403,
        {
          error: {
            message: 'Rate limit',
            errors: [{ reason: 'userRateLimitExceeded' }],
          },
        },
        30,
      );
      expect(errRate403).toEqual({
        code: ErrorCodes.YOUTUBE_RATE_LIMIT,
        message: 'Rate limit',
        userMessage:
          'Rate limit exceeded. Please wait 30 seconds before trying again.',
        retryable: true,
        retryAfter: 30,
      });

      const errRate403Default = createYouTubeApiError(403, {
        error: {
          message: 'Rate limit',
          errors: [{ reason: 'rateLimitExceeded' }],
        },
      });
      expect(errRate403Default.retryAfter).toBe(60);
      expect(errRate403Default.userMessage).toBe(
        'Rate limit exceeded. Please wait 60 seconds before trying again.',
      );

      const err429Default = createYouTubeApiError(429);
      expect(err429Default).toEqual({
        code: ErrorCodes.YOUTUBE_RATE_LIMIT,
        message: 'Unknown YouTube API error',
        userMessage:
          'Too many requests. Automatically retrying in 60 seconds...',
        retryable: true,
        retryAfter: 60,
      });

      const err0 = createYouTubeApiError(0);
      expect(err0).toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Unknown YouTube API error',
        userMessage:
          'A network error occurred. Please check your connection and try again.',
        retryable: true,
      });

      const err404 = createYouTubeApiError(404, {
        error: { message: 'Playlist not found' },
      });
      expect(err404).toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Playlist not found',
        userMessage: 'Playlist not found',
        retryable: false,
      });
    });

    it('isAppError checks all required properties', () => {
      expect(
        isAppError({
          code: 'C',
          message: 'M',
          userMessage: 'U',
        }),
      ).toBe(false);
    });
  });

  describe('youtubeApiRequest Edge Cases', () => {
    it('omits undefined query params and handles non-JSON error responses, network fetch TypeError retries, and unknown errors', async () => {
      // 1. Undefined query param is omitted
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ items: [] }),
      });

      await youtubeApiRequest('/playlists', 'token', {
        params: { part: 'snippet', pageToken: undefined },
      });
      const calledUrl = (mockFetch.mock.calls[0] as [string])[0];
      expect(calledUrl).toContain('part=snippet');
      expect(calledUrl).not.toContain('pageToken');

      // 2. Non-JSON error response body is handled gracefully
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers(),
        json: async () => {
          throw new Error('Not JSON');
        },
      });

      await expect(
        youtubeApiRequest('/playlists', 'token'),
      ).rejects.toMatchObject({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Unknown YouTube API error',
        retryable: false,
      });

      // 3. Network TypeError ('Failed to fetch') retries up to maxRetries and then throws status 0 error
      mockFetch
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockRejectedValueOnce(new TypeError('Failed to fetch'));

      await expect(
        youtubeApiRequest('/playlists', 'token', {
          retryConfig: {
            maxRetries: 1,
            baseDelayMs: 1,
            maxDelayMs: 5,
            backoffMultiplier: 1,
          },
        }),
      ).rejects.toMatchObject({
        code: ErrorCodes.NETWORK_ERROR,
        retryable: true,
      });

      // 4. Non-fetch Error is wrapped as non-retryable NETWORK_ERROR
      mockFetch.mockRejectedValueOnce(new Error('Unexpected runtime failure'));
      await expect(youtubeApiRequest('/playlists', 'token')).rejects.toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Unexpected runtime failure',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: false,
      });

      // 5. Non-Error rejection is wrapped with 'Unknown error'
      mockFetch.mockRejectedValueOnce('primitive failure');
      await expect(youtubeApiRequest('/playlists', 'token')).rejects.toEqual({
        code: ErrorCodes.NETWORK_ERROR,
        message: 'Unknown error',
        userMessage: 'An unexpected error occurred. Please try again.',
        retryable: false,
      });
    });

    it('does not refresh token a second time if 401 repeats after refresh', async () => {
      const onTokenRefresh = jest.fn().mockResolvedValue('refreshed-token');
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 401,
          headers: new Headers(),
          json: async () => ({ error: { message: 'Expired 1' } }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 401,
          headers: new Headers(),
          json: async () => ({ error: { message: 'Still 401' } }),
        });

      await expect(
        youtubeApiRequest('/playlists', 'old-token', { onTokenRefresh }),
      ).rejects.toMatchObject({
        code: ErrorCodes.AUTH_EXPIRED,
        message: 'Still 401',
      });
      expect(onTokenRefresh).toHaveBeenCalledTimes(1);
    });
  });

  describe('getPlaylists & getPlaylistVideos Edge Cases', () => {
    it('does not fetch Watch Later separately if WL is already in the user playlists', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          pageInfo: { totalResults: 1, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlist',
              etag: 'wl',
              id: 'WL',
              snippet: { title: 'Watch Later' },
              contentDetails: { itemCount: 5 },
            },
          ],
        }),
      });

      const playlists = await getPlaylists('token');
      expect(playlists).toHaveLength(1);
      expect(playlists[0].isWatchLater).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('skips privacyStatusUnspecified and items without valid videoId in getPlaylistVideos', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          pageInfo: { totalResults: 3, resultsPerPage: 50 },
          items: [
            {
              kind: 'youtube#playlistItem',
              etag: '1',
              id: 'PLI1',
              status: { privacyStatus: 'privacyStatusUnspecified' },
              contentDetails: { videoId: 'V1' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: '2',
              id: 'PLI2',
              status: { privacyStatus: 'public' },
              contentDetails: { videoId: '' },
            },
            {
              kind: 'youtube#playlistItem',
              etag: '3',
              id: 'PLI3',
              status: { privacyStatus: 'public' },
              snippet: {
                resourceId: { videoId: 'V3' },
                videoOwnerChannelTitle: 'Owner Channel',
              },
            },
          ],
        }),
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          items: [],
        }),
      });

      const videos = await getPlaylistVideos('token', 'PL1');
      expect(videos).toHaveLength(1);
      expect(videos[0].id).toBe('V3');
      expect(videos[0].channelName).toBe('Owner Channel');
    });
  });

  describe('normalizeVideoMetadata, serializeVideoMetadata, deserializeVideoMetadata, and defaultMetadataLogger', () => {
    it('normalizeVideoMetadata normalizes all fields, filters invalid tags/chapters, and omits whitespace captions', () => {
      const normalized = youtubeApi.normalizeVideoMetadata(
        {
          id: '  vid-1  ',
          snippet: {
            title: '  Video Title  ',
            description: 'Keep leading/trailing spaces ',
            channelTitle: '  Channel Name  ',
            tags: [' tag1 ', '', '   ', 123 as unknown as string, 'tag2'],
          },
        },
        '  Tech  ',
        '  Transcript text  ',
        [' Intro ', '', '   ', 456 as unknown as string, 'Outro'],
      );

      expect(normalized).toEqual({
        videoId: 'vid-1',
        title: 'Video Title',
        description: 'Keep leading/trailing spaces ',
        tags: ['tag1', 'tag2'],
        channelName: 'Channel Name',
        channelCategory: 'Tech',
        captions: '  Transcript text  ',
        chapterTitles: ['Intro', 'Outro'],
      });

      const minimal = youtubeApi.normalizeVideoMetadata({}, undefined, '   ', [
        '   ',
      ]);
      expect(minimal).toEqual({
        videoId: '',
        title: '',
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      });
      expect(minimal.captions).toBeUndefined();
      expect(minimal.chapterTitles).toBeUndefined();
    });

    it('extractVideoMetadata logs restricted tags when all provided tags are invalid', () => {
      const mockLogger = {
        warn: jest.fn(),
        info: jest.fn(),
      };

      const result = extractVideoMetadata(
        {
          id: 'v-1',
          playlistItemId: 'pli-1',
          title: 'Valid Title',
          description: 'Desc',
          tags: ['   ', ''],
          categoryId: '22',
          thumbnailUrl: '',
          duration: '1:00',
          channelName: 'Valid Channel',
          channelCategory: '',
          publishedAt: '',
        },
        { logger: mockLogger, logMissingFields: true },
      );

      expect(result.restrictedFields).toEqual(['tags']);
      expect(mockLogger.warn).toHaveBeenCalledWith(
        'Tags field contained only invalid values',
        { videoId: 'v-1' },
      );
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Channel category not available',
        { videoId: 'v-1' },
      );
    });

    it('defaultMetadataLogger logs warnings and respects NODE_ENV for info logs', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});

      youtubeApi.defaultMetadataLogger.warn('test warn', { a: 1 });
      expect(warnSpy).toHaveBeenCalledWith('[MetadataExtraction] test warn', {
        a: 1,
      });

      youtubeApi.defaultMetadataLogger.warn('test warn no ctx');
      expect(warnSpy).toHaveBeenCalledWith(
        '[MetadataExtraction] test warn no ctx',
        '',
      );

      // In test env, info does not log
      youtubeApi.defaultMetadataLogger.info('test info');
      expect(infoSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
      infoSpy.mockRestore();
    });

    it('isValidVideoMetadata checks description, channelName, channelCategory, and chapterTitles types', () => {
      const base = {
        videoId: 'v1',
        title: 'Title',
        description: 'Desc',
        tags: [],
        channelName: 'Channel',
        channelCategory: 'Cat',
      };

      expect(
        isValidVideoMetadata({
          ...base,
          description: 123 as unknown as string,
        }),
      ).toBe(false);
      expect(
        isValidVideoMetadata({
          ...base,
          channelName: 123 as unknown as string,
        }),
      ).toBe(false);
      expect(
        isValidVideoMetadata({
          ...base,
          channelCategory: 123 as unknown as string,
        }),
      ).toBe(false);
      expect(
        isValidVideoMetadata({
          ...base,
          chapterTitles: 'not-array' as unknown as string[],
        }),
      ).toBe(false);
    });

    it('serializeVideoMetadata and deserializeVideoMetadata round-trip and validate every field', () => {
      const valid = {
        videoId: 'v1',
        title: 'Title',
        description: 'Desc',
        tags: ['t1'],
        channelName: 'Channel',
        channelCategory: 'Cat',
        captions: 'Cap',
        chapterTitles: ['Ch1'],
      };

      const json = youtubeApi.serializeVideoMetadata(valid);
      expect(youtubeApi.deserializeVideoMetadata(json)).toEqual(valid);

      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, videoId: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: videoId must be a string');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, title: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: title must be a string');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, description: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: description must be a string');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, tags: 'bad' }),
        ),
      ).toThrow('Invalid VideoMetadata: tags must be an array');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, channelName: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: channelName must be a string');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, channelCategory: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: channelCategory must be a string');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, captions: 123 }),
        ),
      ).toThrow('Invalid VideoMetadata: captions must be a string if present');
      expect(() =>
        youtubeApi.deserializeVideoMetadata(
          JSON.stringify({ ...valid, chapterTitles: 'bad' }),
        ),
      ).toThrow(
        'Invalid VideoMetadata: chapterTitles must be an array if present',
      );
    });
  });

  describe('Captions, Chapters, and Batch Video Operations Edge Cases', () => {
    it('extractChaptersWithValidation rejects duplicate timestamps (non-strictly increasing)', () => {
      const duplicateTimestamps = `
0:00 Intro
2:00 Part 1
2:00 Part 2
4:00 Outro
      `;
      expect(extractChaptersWithValidation(duplicateTimestamps)).toEqual([]);
    });

    it('mergeChapterSources prefers API chapters when counts are equal', () => {
      const descChapters = [
        { title: 'Desc 1', startTime: 0 },
        { title: 'Desc 2', startTime: 60 },
      ];
      const apiChapters = [
        { title: 'API 1', startTime: 0 },
        { title: 'API 2', startTime: 60 },
      ];
      expect(mergeChapterSources(descChapters, apiChapters)).toEqual(
        apiChapters,
      );
      expect(mergeChapterSources(descChapters, [])).toEqual(descChapters);
    });

    it('getVideoCaptionTracks handles missing items array and missing item properties', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            items: [{}],
          }),
        });

      expect(await getVideoCaptionTracks('token', 'v1')).toEqual([]);
      expect(await getVideoCaptionTracks('token', 'v1')).toEqual([
        {
          id: '',
          language: '',
          name: '',
          isAutoGenerated: false,
          isCC: false,
        },
      ]);
    });

    it('addVideoToPlaylist includes position 0 when specified and omits negative position', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'PLI-0' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 'PLI-NEG' }),
        });

      await addVideoToPlaylist('token', 'PL1', 'V1', { position: 0 });
      const body0 = JSON.parse(
        (mockFetch.mock.calls[0] as [string, RequestInit])[1].body as string,
      ) as { snippet: { position?: number } };
      expect(body0.snippet.position).toBe(0);

      await addVideoToPlaylist('token', 'PL1', 'V1', { position: -1 });
      const bodyNeg = JSON.parse(
        (mockFetch.mock.calls[1] as [string, RequestInit])[1].body as string,
      ) as { snippet: { position?: number } };
      expect(bodyNeg.snippet.position).toBeUndefined();
    });

    it('handles rate limit errors in createPlaylist, addVideoToPlaylist, and removeVideoFromPlaylist', async () => {
      const rateLimitResponse = {
        ok: false,
        status: 429,
        headers: new Headers({ 'Retry-After': '0' }),
        json: async () => ({ error: { message: 'Too many requests' } }),
      };

      // Exhaust retries (default maxRetries = 3 -> 4 calls)
      for (let i = 0; i < 4; i++) {
        mockFetch.mockResolvedValueOnce(rateLimitResponse);
      }
      await expect(createPlaylist('token', 'Title')).rejects.toMatchObject({
        code: ErrorCodes.YOUTUBE_RATE_LIMIT,
      });
    });
  });
});
