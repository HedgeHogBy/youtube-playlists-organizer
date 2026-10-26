import {
  LLMResponseParseError,
  extractJsonFromResponse,
  parseRawCategories,
  validateAndTransformCategories,
  parseLLMResponse,
  validateCategorizationResult,
} from './response-parser';
import type { VideoMetadata } from '../types';
import type { RawCategory, CategorizationResult } from './types';

describe('extractJsonFromResponse', () => {
  it('should extract JSON from markdown code block with and without whitespace', () => {
    const response = '```json\n{"categories": []}\n```';
    expect(extractJsonFromResponse(response)).toBe('{"categories": []}');

    // Multiple whitespace chars after ```json
    const multiWhitespace = '```json   \n\n  {"categories": []}  \n```';
    expect(extractJsonFromResponse(multiWhitespace)).toBe('{"categories": []}');

    // Zero whitespace between ``` and {
    const noWhitespace = '```{"categories": []}```';
    expect(extractJsonFromResponse(noWhitespace)).toBe('{"categories": []}');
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

  it('should extract JSON from markdown code block with surrounding garbage text', () => {
    const response =
      'Here is your JSON output:\n```json\n{"categories": [{"name": "test"}]}\n```\nHope this helps!';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "test"}]}');
  });

  it('should extract JSON object directly with surrounding garbage text', () => {
    const response =
      'Here is the result: \n{"categories": [{"name": "test"}]}\n This is some text after.';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "test"}]}');
  });

  it('should handle multiple markdown code blocks by returning the first one', () => {
    const response =
      '```json\n{"categories": [{"name": "first"}]}\n```\nSome text\n```json\n{"categories": [{"name": "second"}]}\n```';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "first"}]}');
  });

  it('should extract JSON even with tricky characters inside and outside', () => {
    const response =
      'Garbage } { text ```json\n{"categories": [{"name": "tricky } { test"}]}\n```\n More } garbage {';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('{"categories": [{"name": "tricky } { test"}]}');
  });

  it('should handle empty string response', () => {
    const response = '';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('');
  });

  it('should return the original string if it is just a string that looks like an array without proper json wrappers', () => {
    const response = ' [1, 2, 3] ';
    const json = extractJsonFromResponse(response);

    expect(json).toBe('[1, 2, 3]');
  });
});

describe('LLMResponseParseError and parseRawCategories', () => {
  it('should set error.name to LLMResponseParseError and preserve rawResponse and cause', () => {
    const cause = new Error('syntax fail');
    const err = new LLMResponseParseError(
      'Custom parse error',
      'raw-input',
      cause,
    );
    expect(err.name).toBe('LLMResponseParseError');
    expect(err.message).toBe('Custom parse error');
    expect(err.rawResponse).toBe('raw-input');
    expect(err.cause).toBe(cause);
  });

  it('should throw LLMResponseParseError with exact message when JSON parsing fails', () => {
    let caught: unknown;
    try {
      parseRawCategories('not valid json {]');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(LLMResponseParseError);
    const err = caught as LLMResponseParseError;
    expect(err.name).toBe('LLMResponseParseError');
    expect(err.message).toBe('Failed to parse LLM response as JSON');
    expect(err.rawResponse).toBe('not valid json {]');
    expect(err.cause).toBeInstanceOf(Error);
  });

  it('should throw LLMResponseParseError when JSON is a primitive (null, number, string, boolean)', () => {
    for (const primitive of ['null', '123', '"str"', 'true']) {
      expect(() => parseRawCategories(primitive)).toThrow(
        'LLM response is not a valid object or array',
      );
    }
  });

  it('should throw LLMResponseParseError when JSON object is missing categories array', () => {
    expect(() => parseRawCategories('{"other": 123}')).toThrow(
      'LLM response does not contain a categories array',
    );
    expect(() => parseRawCategories('{"categories": "not-an-array"}')).toThrow(
      'LLM response does not contain a categories array',
    );
  });

  it('should throw LLMResponseParseError when category item is null or primitive', () => {
    expect(() => parseRawCategories('{"categories": [null]}')).toThrow(
      'Category at index 0 is not an object',
    );
    expect(() => parseRawCategories('{"categories": ["str"]}')).toThrow(
      'Category at index 0 is not an object',
    );
    expect(() => parseRawCategories('[123]')).toThrow(
      'Category at index 0 is not an object',
    );
  });

  it('should throw LLMResponseParseError when category name is missing, non-string, or whitespace-only', () => {
    expect(() =>
      parseRawCategories('```json\n[{"videoIds": ["v1"]}]\n```'),
    ).toThrow('Category at index 0 has invalid or missing name');
    expect(() =>
      parseRawCategories('{"categories": [{"name": 123, "videoIds": ["v1"]}]}'),
    ).toThrow('Category at index 0 has invalid or missing name');
    expect(() =>
      parseRawCategories(
        '{"categories": [{"name": "   ", "videoIds": ["v1"]}]}',
      ),
    ).toThrow('Category at index 0 has invalid or missing name');
  });

  it('should throw LLMResponseParseError when category videoIds is missing or not an array', () => {
    expect(() =>
      parseRawCategories('{"categories": [{"name": "Cat"}]}'),
    ).toThrow('Category at index 0 has invalid or missing videoIds array');
    expect(() =>
      parseRawCategories('{"categories": [{"name": "Cat", "videoIds": "v1"}]}'),
    ).toThrow('Category at index 0 has invalid or missing videoIds array');
  });

  it('should trim category names, filter out non-string and empty/whitespace videoIds, and clamp confidence', () => {
    const raw = JSON.stringify({
      categories: [
        {
          name: '  Music & Audio  ',
          videoIds: ['', '   ', 123, null, 'v1', 'v2'],
          confidence: 1.5,
        },
        {
          name: 'Gaming',
          videoIds: ['v3'],
          confidence: -0.5,
        },
        {
          name: 'DefaultConf',
          videoIds: ['v4'],
        },
      ],
    });

    const parsed = parseRawCategories(raw);
    expect(parsed).toEqual([
      { name: 'Music & Audio', videoIds: ['v1', 'v2'], confidence: 1 },
      { name: 'Gaming', videoIds: ['v3'], confidence: 0 },
      { name: 'DefaultConf', videoIds: ['v4'], confidence: 0.8 },
    ]);
  });
});

describe('validateAndTransformCategories and parseLLMResponse', () => {
  const inputVideos: VideoMetadata[] = [
    {
      videoId: 'v1',
      title: 'Video 1',
      description: '',
      tags: [],
      channelName: 'C1',
      channelCategory: '',
    },
    {
      videoId: 'v2',
      title: 'Video 2',
      description: '',
      tags: [],
      channelName: 'C2',
      channelCategory: '',
    },
    {
      videoId: 'v3',
      title: 'Video 3',
      description: '',
      tags: [],
      channelName: 'C3',
      channelCategory: '',
    },
  ];

  it('should transform categories, match existing playlists with trimming/case-insensitivity, and populate failedVideos', () => {
    const rawCategories: RawCategory[] = [
      { name: '  music  ', videoIds: ['v1', 'unknown-id'] },
      { name: 'Tech', videoIds: ['v1', 'v2'], confidence: 0.95 },
      { name: 'Empty After Filter', videoIds: ['unknown-id'] },
    ];
    const existingPlaylists = [
      { id: 'pl-other', title: 'Other Playlist' },
      { id: 'pl-music', title: '  MUSIC  ' },
    ];

    const res = validateAndTransformCategories(
      rawCategories,
      inputVideos,
      existingPlaylists,
    );

    expect(res.categories).toHaveLength(2);
    expect(res.categories[0].id).toMatch(/^cat-\d+-/);
    expect(res.categories[0].name).toBe('  music  ');
    expect(res.categories[0].videoIds).toEqual(['v1']);
    expect(res.categories[0].matchingPlaylistId).toBe('pl-music');
    expect(res.categories[0].confidence).toBe(0.8);

    expect(res.categories[1].name).toBe('Tech');
    expect(res.categories[1].videoIds).toEqual(['v2']);
    expect(res.categories[1].matchingPlaylistId).toBeUndefined();
    expect(res.categories[1].confidence).toBe(0.95);

    expect(res.failedVideoIds).toEqual(['v3']);
    expect(res.failedVideos).toHaveLength(1);
    expect(res.failedVideos[0]).toEqual({
      videoId: 'v3',
      title: 'Video 3',
      reason: 'Video was not assigned to any category by the LLM analysis',
      retryable: true,
      failedAt: expect.any(String),
    });
  });

  it('should fallback to Unknown Video if inputVideo title is undefined and parse full LLM response', () => {
    const videosWithMissingTitle = [
      {
        videoId: 'v-no-title',
        title: undefined as unknown as string,
        description: '',
        tags: [],
        channelName: '',
        channelCategory: '',
      },
    ];
    const responseStr = JSON.stringify({
      categories: [{ name: 'Cat1', videoIds: [] }],
    });

    const result = parseLLMResponse(responseStr, videosWithMissingTitle);
    expect(result.categories).toEqual([]);
    expect(result.failedVideoIds).toEqual(['v-no-title']);
    expect(result.failedVideos[0].title).toBe('Unknown Video');
    expect(result.rawResponse).toBe(responseStr);
  });
});

describe('validateCategorizationResult', () => {
  it('should return valid: true with empty errors for a valid CategorizationResult of up to 10 categories', () => {
    const validCategories = Array.from({ length: 10 }, (_, i) => ({
      id: `cat-${i}`,
      name: `Category ${i}`,
      videoIds: [`v-${i}`],
      confidence: 0.9,
    }));

    const result: CategorizationResult = {
      categories: validCategories,
      failedVideoIds: [],
      failedVideos: [],
      rawResponse: '{}',
    };

    const validation = validateCategorizationResult(result);
    expect(validation).toEqual({
      valid: true,
      errors: [],
    });
  });

  it('should detect too many categories, empty categories, and duplicate video assignments with exact messages', () => {
    const categories = Array.from({ length: 11 }, (_, i) => ({
      id: `cat-${i}`,
      name: `Cat${i}`,
      videoIds: i < 2 ? [] : i < 5 ? ['dup-1', 'dup-2'] : [`unique-${i}`],
      confidence: 0.8,
    }));

    const result: CategorizationResult = {
      categories,
      failedVideoIds: [],
      failedVideos: [],
      rawResponse: '{}',
    };

    const validation = validateCategorizationResult(result);
    expect(validation.valid).toBe(false);
    expect(validation.errors).toEqual([
      'Too many categories: 11 (max: 10)',
      'Found 2 empty categories: Cat0, Cat1',
      'Found duplicate video assignments: dup-1, dup-2',
    ]);
  });
});
