// LLM Service Unit Tests
// Requirements: 5.1, 5.2, 5.3, 5.4, 5.7

import {
  buildCategorizationPrompt,
  buildCategorizationMessages,
  formatVideoForPrompt,
  CATEGORIZATION_SYSTEM_PROMPT,
} from './prompt';
import {
  extractJsonFromResponse,
  parseRawCategories,
  validateAndTransformCategories,
  parseLLMResponse,
  LLMResponseParseError,
} from './response-parser';
import {
  getProviderById,
  getAllProviders,
  detectProviderForApiKey,
  validateCategorizationResult,
  matchCategoriesToPlaylists,
  findMatchingPlaylist,
  MAX_CATEGORIES_PER_BATCH,
} from './service';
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

      expect(formatted).toContain('Video ID: abc123xyz45');
      expect(formatted).toContain('Title: Minimal Video');
      expect(formatted).not.toContain('Description:');
      expect(formatted).not.toContain('Tags:');
    });

    it('should truncate long descriptions', () => {
      const longDescVideo: VideoMetadata = {
        ...sampleVideo,
        description: 'A'.repeat(600),
      };

      const formatted = formatVideoForPrompt(longDescVideo);

      expect(formatted).toContain('...');
      expect(formatted.length).toBeLessThan(1000);
    });
  });

  describe('buildCategorizationPrompt', () => {
    it('should build prompt with video count', () => {
      const prompt = buildCategorizationPrompt(sampleVideos);

      expect(prompt).toContain('3 videos');
      expect(prompt).toContain('Video 1');
      expect(prompt).toContain('Video 2');
      expect(prompt).toContain('Video 3');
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
  describe('extractJsonFromResponse', () => {
    it('should extract JSON from markdown code block', () => {
      const response = '```json\n{"categories": []}\n```';
      const json = extractJsonFromResponse(response);

      expect(json).toBe('{"categories": []}');
    });

    it('should extract JSON from plain code block', () => {
      const response = '```\n{"categories": []}\n```';
      const json = extractJsonFromResponse(response);

      expect(json).toBe('{"categories": []}');
    });

    it('should extract JSON object directly', () => {
      const response = 'Here is the result: {"categories": []}';
      const json = extractJsonFromResponse(response);

      expect(json).toBe('{"categories": []}');
    });

    it('should return trimmed response if no JSON found', () => {
      const response = '  no json here  ';
      const json = extractJsonFromResponse(response);

      expect(json).toBe('no json here');
    });
  });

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

      // First category gets the video
      expect(categories[0].videoIds).toContain('dQw4w9WgXcQ');
      // Second category should be empty and filtered out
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

      expect(providers.length).toBeGreaterThanOrEqual(4);
      expect(providers.map((p) => p.providerId)).toContain('openai');
      expect(providers.map((p) => p.providerId)).toContain('google');
      expect(providers.map((p) => p.providerId)).toContain('anthropic');
      expect(providers.map((p) => p.providerId)).toContain('groq');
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

  describe('detectProviderForApiKey', () => {
    it('should detect OpenAI key', () => {
      const provider = detectProviderForApiKey(
        'sk-abcdefghijklmnopqrstuvwxyz123456789012345678',
      );

      expect(provider?.providerId).toBe('openai');
    });

    it('should detect OpenAI project key', () => {
      const provider = detectProviderForApiKey(
        'sk-proj-abcdefghijklmnopqrstuvwxyz1234567890123456',
      );

      expect(provider?.providerId).toBe('openai');
    });

    it('should detect Google key', () => {
      // Google API keys are exactly 39 characters: AIza + 35 chars
      const provider = detectProviderForApiKey(
        'AIzaSyAbcdefghijklmnopqrstuvwxyz1234567',
      );

      expect(provider?.providerId).toBe('google');
    });

    it('should detect Anthropic key', () => {
      const provider = detectProviderForApiKey(
        'sk-ant-abcdefghijklmnopqrstuvwxyz12345678',
      );

      expect(provider?.providerId).toBe('anthropic');
    });

    it('should detect Groq key', () => {
      const provider = detectProviderForApiKey(
        'gsk_abcdefghijklmnopqrstuvwxyz12345678',
      );

      expect(provider?.providerId).toBe('groq');
    });

    it('should return null for invalid key', () => {
      const provider = detectProviderForApiKey('invalid-key');

      expect(provider).toBeNull();
    });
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

  it('should detect duplicate video assignments', () => {
    const result = {
      categories: [
        { id: '1', name: 'Tech', videoIds: ['abc', 'def'], confidence: 0.9 },
        { id: '2', name: 'Music', videoIds: ['abc'], confidence: 0.8 },
      ],
      failedVideoIds: [],
      failedVideos: [],
    };

    const validation = validateCategorizationResult(result);

    expect(validation.valid).toBe(false);
    expect(validation.errors.some((e) => e.includes('duplicate'))).toBe(true);
  });
});

describe('MAX_CATEGORIES_PER_BATCH', () => {
  it('should be 10', () => {
    expect(MAX_CATEGORIES_PER_BATCH).toBe(10);
  });
});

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

describe('Playlist Matching', () => {
  // Requirements: 5.4 - Check existing YouTube playlists and map matching categories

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
