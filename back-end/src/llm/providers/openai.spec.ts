/**
 * Unit tests for OpenAI LLM Provider
 * Requirements: 5.1, 5.2, 5.3, 5.7
 */

import { OpenAIProvider, openaiProvider } from './openai';
import { DEFAULT_LLM_CONFIG, LLMProviderError } from '../types';
import { LLMResponseParseError } from '../response-parser';
import type { VideoMetadata } from '../../types';

const mockVideos: VideoMetadata[] = [
  {
    videoId: 'vid-1',
    title: 'Intro to Rust',
    description: 'Ownership and borrowing',
    tags: ['rust'],
    channelName: 'Rustaceans',
    channelCategory: 'Education',
  },
];

const validLLMJson = JSON.stringify({
  categories: [
    {
      name: 'Systems Programming',
      videoIds: ['vid-1'],
      confidence: 0.9,
    },
  ],
});

describe('OpenAIProvider', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exposes providerId, providerName, and singleton instance', () => {
    const provider = new OpenAIProvider();
    expect(provider.providerId).toBe('openai');
    expect(provider.providerName).toBe('OpenAI');
    expect(openaiProvider).toBeInstanceOf(OpenAIProvider);
  });

  it('returns empty categorization result immediately when videos array is empty', async () => {
    const result = await openaiProvider.categorizeVideos([], {
      apiKey: 'sk-openai-test',
      model: 'gpt-4o-mini',
    });

    expect(result).toEqual({
      categories: [],
      failedVideoIds: [],
      failedVideos: [],
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends properly formatted request with Bearer token and json_object format, then parses response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: { content: validLLMJson },
            finish_reason: 'stop',
          },
        ],
      }),
    });

    const result = await openaiProvider.categorizeVideos(mockVideos, {
      apiKey: 'sk-proj-abc123',
      model: 'gpt-4o-mini',
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer sk-proj-abc123',
    });

    const parsedBody = JSON.parse(options.body);
    expect(parsedBody.model).toBe('gpt-4o-mini');
    expect(parsedBody.messages).toHaveLength(2);
    expect(parsedBody.messages[0].role).toBe('system');
    expect(parsedBody.messages[1].role).toBe('user');
    expect(parsedBody.temperature).toBe(DEFAULT_LLM_CONFIG.temperature);
    expect(parsedBody.max_tokens).toBe(DEFAULT_LLM_CONFIG.maxTokens);
    expect(parsedBody.response_format).toEqual({ type: 'json_object' });

    expect(result.categories).toHaveLength(1);
    expect(result.categories[0].name).toBe('Systems Programming');
    expect(result.categories[0].videoIds).toEqual(['vid-1']);
  });

  it('overrides default config with custom temperature and maxTokens when provided', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          { message: { content: validLLMJson }, finish_reason: 'stop' },
        ],
      }),
    });

    await openaiProvider.categorizeVideos(
      mockVideos,
      { apiKey: 'sk-openai', model: 'gpt-4o' },
      { temperature: 0.5, maxTokens: 2048 },
    );

    const [, options] = (global.fetch as jest.Mock).mock.calls[0];
    const parsedBody = JSON.parse(options.body);
    expect(parsedBody.temperature).toBe(0.5);
    expect(parsedBody.max_tokens).toBe(2048);
  });

  it('throws LLMProviderError with kind="auth" on 401 and 403 responses', async () => {
    for (const status of [401, 403]) {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ error: { message: 'Incorrect API key' } }),
      });

      await expect(
        openaiProvider.categorizeVideos(mockVideos, {
          apiKey: 'bad-key',
          model: 'gpt-4o',
        }),
      ).rejects.toMatchObject({
        name: 'LLMProviderError',
        kind: 'auth',
        status,
        message: 'OpenAI categorization failed: Incorrect API key',
      });
    }
  });

  it('throws LLMProviderError with kind="rate_limit" on 429 response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Rate limit reached' } }),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toMatchObject({
      name: 'LLMProviderError',
      kind: 'rate_limit',
      status: 429,
      message: 'OpenAI categorization failed: Rate limit reached',
    });
  });

  it('falls back to default status message when error JSON parsing fails', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => Promise.reject(new Error('Invalid JSON')),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toEqual(
      new LLMProviderError(
        'OpenAI categorization failed: OpenAI API error: 502',
        'unavailable',
        502,
      ),
    );
  });

  it('throws wrapped error when choices array is missing or empty', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ choices: [] }),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toThrow(
      'OpenAI categorization failed: OpenAI returned empty response',
    );

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toThrow(
      'OpenAI categorization failed: OpenAI returned empty response',
    );
  });

  it('throws wrapped error when message content is empty', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '' }, finish_reason: 'stop' }],
      }),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toThrow(
      'OpenAI categorization failed: OpenAI returned empty content',
    );
  });

  it('rethrows LLMResponseParseError without wrapping when response JSON is invalid', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          { message: { content: 'invalid json' }, finish_reason: 'stop' },
        ],
      }),
    });

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toThrow(LLMResponseParseError);
  });

  it('handles non-Error thrown values with "Unknown error" fallback', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(12345);

    await expect(
      openaiProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-openai',
        model: 'gpt-4o',
      }),
    ).rejects.toThrow('OpenAI categorization failed: Unknown error');
  });
});
