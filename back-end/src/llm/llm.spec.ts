// LLM Service Unit Tests
// Requirements: 5.1, 5.2, 5.3, 5.4, 5.7

import {
  buildCategorizationPrompt,
  buildCategorizationMessages,
  formatVideoForPrompt,
  CATEGORIZATION_SYSTEM_PROMPT,
} from './prompt';
import {
  parseRawCategories,
  validateAndTransformCategories,
  parseLLMResponse,
  LLMResponseParseError,
} from './response-parser';
import {
  categorizeVideos,
  getProviderById,
  getAllProviders,
  validateCategorizationResult,
  matchCategoriesToPlaylists,
  findMatchingPlaylist,
  MAX_CATEGORIES_PER_BATCH,
  TierUnavailableError,
  LLMProviderError,
} from './service';
import { providerErrorKindFromStatus } from './types';
import type { VideoMetadata, CategorySuggestion, Playlist } from '../types';

// Test fixtures
const sampleVideo: VideoMetadata = {
  videoId: 'dQw4w9WgXcQ',
  title: 'Test Video Title',
  description: 'A test video description',
  tags: ['test', 'video', 'sample'],
  channelName: 'Test Channel',
  channelCategory: 'Entertainment',
  captions: 'Sample caption text',
  chapterTitles: ['Intro', 'Main Content', 'Outro'],
};

const sampleVideos: VideoMetadata[] = [
  sampleVideo,
  {
    videoId: 'abc123xyz45',
    title: 'Programming Tutorial',
    description: 'Learn to code',
    tags: ['programming', 'tutorial'],
    channelName: 'Code Academy',
    channelCategory: 'Education',
  },
  {
    videoId: 'xyz789abc12',
    title: 'Cooking Recipe',
    description: 'How to make pasta',
    tags: ['cooking', 'recipe', 'food'],
    channelName: 'Chef Kitchen',
    channelCategory: 'Food',
  },
];

// Test fixtures for playlist matching
const samplePlaylists: Playlist[] = [
  {
    id: 'PL_tech_123',
    title: 'Tech Videos',
    description: 'Technology related videos',
    thumbnailUrl: 'https://example.com/thumb1.jpg',
    videoCount: 10,
    updatedAt: '2024-01-01T00:00:00Z',
    isWatchLater: false,
  },
  {
    id: 'PL_music_456',
    title: 'Music Collection',
    description: 'Music videos',
    thumbnailUrl: 'https://example.com/thumb2.jpg',
    videoCount: 25,
    updatedAt: '2024-01-02T00:00:00Z',
    isWatchLater: false,
  },
  {
    id: 'PL_cooking_789',
    title: 'Cooking Tutorials',
    description: 'Cooking and recipe videos',
    thumbnailUrl: 'https://example.com/thumb3.jpg',
    videoCount: 15,
    updatedAt: '2024-01-03T00:00:00Z',
    isWatchLater: false,
  },
];

describe('Prompt Construction', () => {
  describe('formatVideoForPrompt', () => {
    it('should format video with all fields', () => {
      const formatted = formatVideoForPrompt(sampleVideo);

      expect(formatted).toContain('Video ID: dQw4w9WgXcQ');
      expect(formatted).toContain('Title: Test Video Title');
      expect(formatted).toContain('Description: A test video description');
      expect(formatted).toContain('Tags: test, video, sample');
      expect(formatted).toContain('Channel: Test Channel');
      expect(formatted).toContain('Channel Category: Entertainment');
      expect(formatted).toContain('Chapters: Intro, Main Content, Outro');
      expect(formatted).toContain('Captions: Sample caption text');
    });

    it('should handle video with minimal fields', () => {
      const minimalVideo: VideoMetadata = {
        videoId: 'abc123xyz45',
        title: 'Minimal Video',
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      };

      const formatted = formatVideoForPrompt(minimalVideo);

      expect(formatted).toBe('Video ID: abc123xyz45\nTitle: Minimal Video');
      expect(formatted).not.toContain('Description:');
      expect(formatted).not.toContain('Tags:');
      expect(formatted).not.toContain('Channel:');
      expect(formatted).not.toContain('Channel Category:');
      expect(formatted).not.toContain('Chapters:');
      expect(formatted).not.toContain('Captions:');
    });

    it('should omit whitespace-only description and captions, and empty chapterTitles', () => {
      const whitespaceVideo: VideoMetadata = {
        videoId: 'ws123',
        title: 'Whitespace Video',
        description: '   \t\n  ',
        tags: [],
        channelName: '',
        channelCategory: '',
        chapterTitles: [],
        captions: '   \n\t  ',
      };

      const formatted = formatVideoForPrompt(whitespaceVideo);
      expect(formatted).toBe('Video ID: ws123\nTitle: Whitespace Video');
      expect(formatted).not.toContain('Description:');
      expect(formatted).not.toContain('Chapters:');
      expect(formatted).not.toContain('Captions:');
    });

    it('should handle description truncation boundaries at 500 and 501 characters', () => {
      const desc500 = 'D'.repeat(500);
      const formatted500 = formatVideoForPrompt({
        ...sampleVideo,
        description: desc500,
      });
      expect(formatted500).toContain(`Description: ${desc500}`);
      expect(formatted500).not.toContain(`Description: ${desc500}...`);

      const desc501 = 'D'.repeat(501);
      const formatted501 = formatVideoForPrompt({
        ...sampleVideo,
        description: desc501,
      });
      expect(formatted501).toContain(`Description: ${desc500}...`);
      expect(formatted501).not.toContain(desc501);
    });

    it('should handle captions truncation boundaries at 1000 and 1001 characters', () => {
      const cap1000 = 'C'.repeat(1000);
      const formatted1000 = formatVideoForPrompt({
        ...sampleVideo,
        captions: cap1000,
      });
      expect(formatted1000).toContain(`Captions: ${cap1000}`);
      expect(formatted1000).not.toContain(`Captions: ${cap1000}...`);

      const cap1001 = 'C'.repeat(1001);
      const formatted1001 = formatVideoForPrompt({
        ...sampleVideo,
        captions: cap1001,
      });
      expect(formatted1001).toContain(`Captions: ${cap1000}...`);
      expect(formatted1001).not.toContain(cap1001);
    });
  });

  describe('buildCategorizationPrompt', () => {
    it('should build prompt with video count and double-newline section separators', () => {
      const prompt = buildCategorizationPrompt(sampleVideos);

      expect(prompt).toContain('3 videos');
      expect(prompt).toContain(
        `--- Video 1 ---\n${formatVideoForPrompt(sampleVideos[0])}\n\n--- Video 2 ---\n${formatVideoForPrompt(sampleVideos[1])}\n\n--- Video 3 ---\n${formatVideoForPrompt(sampleVideos[2])}`,
      );
    });

    it('should handle empty videos array', () => {
      const prompt = buildCategorizationPrompt([]);

      expect(prompt).toBe('No videos to categorize.');
    });

    it('should include max categories reminder', () => {
      const prompt = buildCategorizationPrompt(sampleVideos);

      expect(prompt).toContain(
        `Maximum ${MAX_CATEGORIES_PER_BATCH} categories`,
      );
    });
  });

  describe('buildCategorizationMessages', () => {
    it('should return system and user messages', () => {
      const messages = buildCategorizationMessages(sampleVideos);

      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe('system');
      expect(messages[0].content).toBe(CATEGORIZATION_SYSTEM_PROMPT);
      expect(messages[1].role).toBe('user');
      expect(messages[1].content).toContain('3 videos');
    });
  });
});

describe('Response Parser', () => {
  describe('parseRawCategories', () => {
    it('should parse valid JSON with categories array', () => {
      const response = JSON.stringify({
        categories: [
          { name: 'Tech', videoIds: ['abc', 'def'], confidence: 0.9 },
          { name: 'Music', videoIds: ['ghi'], confidence: 0.8 },
        ],
      });

      const categories = parseRawCategories(response);

      expect(categories).toHaveLength(2);
      expect(categories[0].name).toBe('Tech');
      expect(categories[0].videoIds).toEqual(['abc', 'def']);
      expect(categories[0].confidence).toBe(0.9);
    });

    it('should parse response with categories wrapper', () => {
      const response = JSON.stringify({
        categories: [{ name: 'Tech', videoIds: ['abc'] }],
      });

      const categories = parseRawCategories(response);

      expect(categories).toHaveLength(1);
      expect(categories[0].name).toBe('Tech');
    });

    it('should throw on invalid JSON', () => {
      expect(() => parseRawCategories('not json')).toThrow(
        LLMResponseParseError,
      );
    });

    it('should throw on missing categories', () => {
      expect(() => parseRawCategories('{"data": []}')).toThrow(
        LLMResponseParseError,
      );
    });

    it('should throw on invalid category structure', () => {
      const response = JSON.stringify({
        categories: [{ name: '', videoIds: [] }],
      });

      expect(() => parseRawCategories(response)).toThrow(LLMResponseParseError);
    });

    it('should default confidence to 0.8 if not provided', () => {
      const response = JSON.stringify({
        categories: [{ name: 'Tech', videoIds: ['abc'] }],
      });

      const categories = parseRawCategories(response);

      expect(categories[0].confidence).toBe(0.8);
    });
  });

  describe('validateAndTransformCategories', () => {
    it('should transform raw categories to CategorySuggestion', () => {
      const rawCategories = [
        {
          name: 'Tech',
          videoIds: ['dQw4w9WgXcQ', 'abc123xyz45'],
          confidence: 0.9,
        },
        { name: 'Food', videoIds: ['xyz789abc12'], confidence: 0.8 },
      ];

      const { categories, failedVideoIds } = validateAndTransformCategories(
        rawCategories,
        sampleVideos,
      );

      expect(categories).toHaveLength(2);
      expect(categories[0].name).toBe('Tech');
      expect(categories[0].videoIds).toEqual(['dQw4w9WgXcQ', 'abc123xyz45']);
      expect(categories[0].id).toBeDefined();
      expect(failedVideoIds).toHaveLength(0);
    });

    it('should filter out invalid video IDs', () => {
      const rawCategories = [
        {
          name: 'Tech',
          videoIds: ['dQw4w9WgXcQ', 'invalid_id'],
          confidence: 0.9,
        },
      ];

      const { categories } = validateAndTransformCategories(
        rawCategories,
        sampleVideos,
      );

      expect(categories[0].videoIds).toEqual(['dQw4w9WgXcQ']);
    });

    it('should prevent duplicate video assignments', () => {
      const rawCategories = [
        { name: 'Tech', videoIds: ['dQw4w9WgXcQ'], confidence: 0.9 },
        { name: 'Other', videoIds: ['dQw4w9WgXcQ'], confidence: 0.8 },
      ];

      const { categories } = validateAndTransformCategories(
        rawCategories,
        sampleVideos,
      );

      expect(categories[0].videoIds).toContain('dQw4w9WgXcQ');
      expect(categories).toHaveLength(1);
    });

    it('should report unassigned videos as failed', () => {
      const rawCategories = [
        { name: 'Tech', videoIds: ['dQw4w9WgXcQ'], confidence: 0.9 },
      ];

      const { failedVideoIds } = validateAndTransformCategories(
        rawCategories,
        sampleVideos,
      );

      expect(failedVideoIds).toContain('abc123xyz45');
      expect(failedVideoIds).toContain('xyz789abc12');
    });

    it('should limit categories to MAX_CATEGORIES_PER_BATCH', () => {
      const rawCategories = Array.from({ length: 15 }, (_, i) => ({
        name: `Category ${i}`,
        videoIds: [`video${i}12345`],
        confidence: 0.9,
      }));

      const videos = Array.from({ length: 15 }, (_, i) => ({
        videoId: `video${i}12345`,
        title: `Video ${i}`,
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      }));

      const { categories } = validateAndTransformCategories(
        rawCategories,
        videos,
      );

      expect(categories.length).toBeLessThanOrEqual(MAX_CATEGORIES_PER_BATCH);
    });

    it('should match existing playlists case-insensitively', () => {
      const rawCategories = [
        { name: 'TECH VIDEOS', videoIds: ['dQw4w9WgXcQ'], confidence: 0.9 },
      ];

      const existingPlaylists = [{ id: 'PL123', title: 'Tech Videos' }];

      const { categories } = validateAndTransformCategories(
        rawCategories,
        sampleVideos,
        existingPlaylists,
      );

      expect(categories[0].matchingPlaylistId).toBe('PL123');
    });
  });

  describe('parseLLMResponse', () => {
    it('should parse complete LLM response', () => {
      const response = JSON.stringify({
        categories: [
          {
            name: 'Entertainment',
            videoIds: ['dQw4w9WgXcQ'],
            confidence: 0.95,
          },
          { name: 'Education', videoIds: ['abc123xyz45'], confidence: 0.9 },
          { name: 'Food', videoIds: ['xyz789abc12'], confidence: 0.85 },
        ],
      });

      const result = parseLLMResponse(response, sampleVideos);

      expect(result.categories).toHaveLength(3);
      expect(result.failedVideoIds).toHaveLength(0);
      expect(result.rawResponse).toBe(response);
    });
  });
});

describe('Provider Registry', () => {
  describe('getAllProviders', () => {
    it('should return all registered providers', () => {
      const providers = getAllProviders();

      expect(providers.length).toBeGreaterThanOrEqual(3);
      expect(providers.map((p) => p.providerId)).toContain('openai');
      expect(providers.map((p) => p.providerId)).toContain('google');
      expect(providers.map((p) => p.providerId)).toContain('anthropic');
    });
  });

  describe('getProviderById', () => {
    it('should return provider by ID', () => {
      const provider = getProviderById('openai');

      expect(provider).not.toBeNull();
      expect(provider?.providerId).toBe('openai');
      expect(provider?.providerName).toBe('OpenAI');
    });

    it('should return null for unknown provider', () => {
      const provider = getProviderById('unknown');

      expect(provider).toBeNull();
    });
  });

  describe('categorizeVideos with tiers', () => {
    it('throws TierUnavailableError with exact message when tier has no configured candidates', async () => {
      const originalEnv = process.env;
      process.env = { ...originalEnv };
      delete process.env.OPENAI_API_KEY;
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.GOOGLE_API_KEY;

      await expect(
        categorizeVideos(sampleVideos, { tier: 'fast' }),
      ).rejects.toThrow(
        'Categorization tier "fast" is not available in the current deployment.',
      );

      process.env = originalEnv;
    });

    it('returns empty result when videos array is empty without invoking provider', async () => {
      const originalEnv = process.env;
      process.env = { ...originalEnv, GEMINI_API_KEY: 'AIza-test-key' };

      const googleProvider = getProviderById('google')!;
      const spy = { called: false };
      const origCategorize = googleProvider.categorizeVideos;
      googleProvider.categorizeVideos = async () => {
        spy.called = true;
        return { categories: [], failedVideoIds: [], failedVideos: [] };
      };

      try {
        const result = await categorizeVideos([], { tier: 'fast' });
        expect(spy.called).toBe(false);
        expect(result.categories).toEqual([]);
        expect(result.failedVideoIds).toEqual([]);
        expect(result.failedVideos).toEqual([]);
        expect(result.tier).toBe('fast');
        expect(result.provider).toBe('google');
      } finally {
        googleProvider.categorizeVideos = origCategorize;
        process.env = originalEnv;
      }
    });

    it('invokes provider with clamped maxCategories, matches existingPlaylists, and enforces MAX_CATEGORIES_PER_BATCH slice boundary', async () => {
      const originalEnv = process.env;
      process.env = { ...originalEnv, GEMINI_API_KEY: 'AIza-test-key' };

      const googleProvider = getProviderById('google')!;
      const origCategorize = googleProvider.categorizeVideos;
      const receivedConfigs: unknown[] = [];

      try {
        // 1. Custom config with maxCategories < 10 and existingPlaylists matching
        googleProvider.categorizeVideos = async (_videos, _inv, cfg) => {
          receivedConfigs.push(cfg);
          return {
            categories: Array.from({ length: 10 }, (_, i) => ({
              id: `cat-${i}`,
              name: i === 0 ? 'Tech Videos' : `Cat ${i}`,
              videoIds: [`v-${i}`],
              confidence: 0.9,
            })),
            failedVideoIds: [],
            failedVideos: [],
          };
        };

        const res10 = await categorizeVideos(sampleVideos, {
          tier: 'fast',
          config: { temperature: 0.5, maxCategories: 5 },
          existingPlaylists: samplePlaylists,
        });

        expect(receivedConfigs[0]).toEqual({
          temperature: 0.5,
          maxCategories: 5,
        });
        expect(res10.categories).toHaveLength(10);
        expect(res10.categories[0].matchingPlaylistId).toBe('PL_tech_123');
        expect(res10.tier).toBe('fast');
        expect(res10.provider).toBe('google');

        // 2. Config with maxCategories > 10 should clamp to 10, and >10 returned categories should be sliced to 10
        let lowerCaseCalledOnEmptyPlaylists = false;
        const twelveCategories: CategorySuggestion[] = Array.from(
          { length: 12 },
          (_, i) => ({
            id: `cat-${i}`,
            name: {
              toLowerCase() {
                lowerCaseCalledOnEmptyPlaylists = true;
                return `cat ${i}`;
              },
            } as unknown as string,
            videoIds: [`v-${i}`],
            confidence: 0.8,
          }),
        );
        let sliceCalledOn12 = false;
        const origSlice = twelveCategories.slice;
        twelveCategories.slice = function (...args) {
          sliceCalledOn12 = true;
          return origSlice.apply(this, args);
        };

        googleProvider.categorizeVideos = async (_videos, _inv, cfg) => {
          receivedConfigs.push(cfg);
          return {
            categories: twelveCategories,
            failedVideoIds: [],
            failedVideos: [],
          };
        };

        const res12 = await categorizeVideos(sampleVideos, {
          tier: 'fast',
          config: { maxCategories: 25 },
          existingPlaylists: [],
        });

        expect(receivedConfigs[1]).toEqual({ maxCategories: 10 });
        expect(lowerCaseCalledOnEmptyPlaylists).toBe(false);
        expect(sliceCalledOn12).toBe(true);
        expect(res12.categories).toHaveLength(10);

        // 3. When exactly 10 categories are returned, .slice should NOT be called
        const exactTenCategories: CategorySuggestion[] = Array.from(
          { length: 10 },
          (_, i) => ({
            id: `cat-${i}`,
            name: `Cat ${i}`,
            videoIds: [`v-${i}`],
            confidence: 0.8,
          }),
        );
        let sliceCalledOn10 = false;
        exactTenCategories.slice = function (...args) {
          sliceCalledOn10 = true;
          return Array.prototype.slice.apply(this, args);
        };

        googleProvider.categorizeVideos = async (_videos, _inv, cfg) => {
          receivedConfigs.push(cfg);
          return {
            categories: exactTenCategories,
            failedVideoIds: [],
            failedVideos: [],
          };
        };

        await categorizeVideos(sampleVideos, { tier: 'fast' });
        expect(receivedConfigs[2]).toEqual({ maxCategories: 10 });
        expect(sliceCalledOn10).toBe(false);
      } finally {
        googleProvider.categorizeVideos = origCategorize;
        process.env = originalEnv;
      }
    });
  });
});

describe('Custom LLM Error Classes and Status Mapper', () => {
  it('constructs TierUnavailableError and LLMProviderError and maps HTTP statuses', () => {
    const tierErr = new TierUnavailableError('Custom tier msg');
    expect(tierErr.message).toBe('Custom tier msg');
    expect(tierErr.name).toBe('TierUnavailableError');

    const providerErr = new LLMProviderError('Auth failed', 'auth', 401);
    expect(providerErr.message).toBe('Auth failed');
    expect(providerErr.kind).toBe('auth');
    expect(providerErr.status).toBe(401);
    expect(providerErr.name).toBe('LLMProviderError');

    expect(providerErrorKindFromStatus(401)).toBe('auth');
    expect(providerErrorKindFromStatus(403)).toBe('auth');
    expect(providerErrorKindFromStatus(429)).toBe('rate_limit');
    expect(providerErrorKindFromStatus(500)).toBe('unavailable');
    expect(providerErrorKindFromStatus(503)).toBe('unavailable');
    expect(providerErrorKindFromStatus(400)).toBe('unknown');
  });
});

describe('Categorization Result Validation', () => {
  it('should validate correct result', () => {
    const result = {
      categories: [
        { id: '1', name: 'Tech', videoIds: ['abc'], confidence: 0.9 },
        { id: '2', name: 'Music', videoIds: ['def'], confidence: 0.8 },
      ],
      failedVideoIds: [],
      failedVideos: [],
    };

    const validation = validateCategorizationResult(result);

    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('should detect too many categories', () => {
    const result = {
      categories: Array.from({ length: 15 }, (_, i) => ({
        id: String(i),
        name: `Category ${i}`,
        videoIds: [`video${i}`],
        confidence: 0.9,
      })),
      failedVideoIds: [],
      failedVideos: [],
    };

    const validation = validateCategorizationResult(result);

    expect(validation.valid).toBe(false);
    expect(
      validation.errors.some((e) => e.includes('Too many categories')),
    ).toBe(true);
  });

  it('should detect empty categories', () => {
    const result = {
      categories: [{ id: '1', name: 'Empty', videoIds: [], confidence: 0.9 }],
      failedVideoIds: [],
      failedVideos: [],
    };

    const validation = validateCategorizationResult(result);

    expect(validation.valid).toBe(false);
    expect(validation.errors.some((e) => e.includes('empty categories'))).toBe(
      true,
    );
  });

  it('should detect duplicate video assignments and format multiple duplicates with comma-space', () => {
    const result = {
      categories: [
        { id: '1', name: 'Tech', videoIds: ['abc', 'def'], confidence: 0.9 },
        { id: '2', name: 'Music', videoIds: ['abc', 'def'], confidence: 0.8 },
      ],
      failedVideoIds: [],
      failedVideos: [],
    };

    const validation = validateCategorizationResult(result);

    expect(validation.valid).toBe(false);
    expect(validation.errors).toContain(
      'Found duplicate video assignments: abc, def',
    );
  });
});

describe('MAX_CATEGORIES_PER_BATCH', () => {
  it('should be 10', () => {
    expect(MAX_CATEGORIES_PER_BATCH).toBe(10);
  });
});

describe('Playlist Matching', () => {
  describe('findMatchingPlaylist', () => {
    it('should find exact match', () => {
      const result = findMatchingPlaylist('Tech Videos', samplePlaylists);

      expect(result).not.toBeNull();
      expect(result?.id).toBe('PL_tech_123');
    });

    it('should find case-insensitive match (lowercase)', () => {
      const result = findMatchingPlaylist('tech videos', samplePlaylists);

      expect(result).not.toBeNull();
      expect(result?.id).toBe('PL_tech_123');
    });

    it('should find case-insensitive match (uppercase)', () => {
      const result = findMatchingPlaylist('TECH VIDEOS', samplePlaylists);

      expect(result).not.toBeNull();
      expect(result?.id).toBe('PL_tech_123');
    });

    it('should find case-insensitive match (mixed case)', () => {
      const result = findMatchingPlaylist('TeCh ViDeOs', samplePlaylists);

      expect(result).not.toBeNull();
      expect(result?.id).toBe('PL_tech_123');
    });

    it('should handle whitespace trimming', () => {
      const result = findMatchingPlaylist('  Tech Videos  ', samplePlaylists);

      expect(result).not.toBeNull();
      expect(result?.id).toBe('PL_tech_123');
    });

    it('should return null for no match', () => {
      const result = findMatchingPlaylist('Gaming Videos', samplePlaylists);

      expect(result).toBeNull();
    });

    it('should return null for empty playlists array', () => {
      const result = findMatchingPlaylist('Tech Videos', []);

      expect(result).toBeNull();
    });

    it('should return null for partial match', () => {
      const result = findMatchingPlaylist('Tech', samplePlaylists);

      expect(result).toBeNull();
    });
  });

  describe('matchCategoriesToPlaylists', () => {
    it('should match categories to existing playlists', () => {
      const categories: CategorySuggestion[] = [
        {
          id: 'cat1',
          name: 'Tech Videos',
          videoIds: ['v1', 'v2'],
          confidence: 0.9,
        },
        {
          id: 'cat2',
          name: 'Music Collection',
          videoIds: ['v3'],
          confidence: 0.85,
        },
      ];

      const result = matchCategoriesToPlaylists(categories, samplePlaylists);

      expect(result[0].matchingPlaylistId).toBe('PL_tech_123');
      expect(result[1].matchingPlaylistId).toBe('PL_music_456');
    });

    it('should match case-insensitively', () => {
      const categories: CategorySuggestion[] = [
        { id: 'cat1', name: 'TECH VIDEOS', videoIds: ['v1'], confidence: 0.9 },
        {
          id: 'cat2',
          name: 'music collection',
          videoIds: ['v2'],
          confidence: 0.85,
        },
      ];

      const result = matchCategoriesToPlaylists(categories, samplePlaylists);

      expect(result[0].matchingPlaylistId).toBe('PL_tech_123');
      expect(result[1].matchingPlaylistId).toBe('PL_music_456');
    });

    it('should not overwrite existing matchingPlaylistId', () => {
      const categories: CategorySuggestion[] = [
        {
          id: 'cat1',
          name: 'Tech Videos',
          videoIds: ['v1'],
          confidence: 0.9,
          matchingPlaylistId: 'existing_id',
        },
      ];

      const result = matchCategoriesToPlaylists(categories, samplePlaylists);

      expect(result[0].matchingPlaylistId).toBe('existing_id');
    });

    it('should leave unmatched categories without matchingPlaylistId', () => {
      const categories: CategorySuggestion[] = [
        {
          id: 'cat1',
          name: 'Gaming Videos',
          videoIds: ['v1'],
          confidence: 0.9,
        },
        { id: 'cat2', name: 'Tech Videos', videoIds: ['v2'], confidence: 0.85 },
      ];

      const result = matchCategoriesToPlaylists(categories, samplePlaylists);

      expect(result[0].matchingPlaylistId).toBeUndefined();
      expect(result[1].matchingPlaylistId).toBe('PL_tech_123');
    });

    it('should handle empty categories array', () => {
      const result = matchCategoriesToPlaylists([], samplePlaylists);

      expect(result).toHaveLength(0);
    });

    it('should handle empty playlists array', () => {
      const categories: CategorySuggestion[] = [
        { id: 'cat1', name: 'Tech Videos', videoIds: ['v1'], confidence: 0.9 },
      ];

      const result = matchCategoriesToPlaylists(categories, []);

      expect(result[0].matchingPlaylistId).toBeUndefined();
    });

    it('should preserve all other category properties', () => {
      const categories: CategorySuggestion[] = [
        {
          id: 'cat1',
          name: 'Tech Videos',
          videoIds: ['v1', 'v2', 'v3'],
          confidence: 0.95,
        },
      ];

      const result = matchCategoriesToPlaylists(categories, samplePlaylists);

      expect(result[0].id).toBe('cat1');
      expect(result[0].name).toBe('Tech Videos');
      expect(result[0].videoIds).toEqual(['v1', 'v2', 'v3']);
      expect(result[0].confidence).toBe(0.95);
      expect(result[0].matchingPlaylistId).toBe('PL_tech_123');
    });
  });
});
