/**
 * Unit tests for Anthropic LLM Provider
 * Requirements: 5.1, 5.2, 5.3, 5.7
 */

import { AnthropicProvider, anthropicProvider } from './anthropic';
import { DEFAULT_LLM_CONFIG, LLMProviderError } from '../types';
import { LLMResponseParseError } from '../response-parser';
import type { VideoMetadata } from '../../types';

const mockVideos: VideoMetadata[] = [
  {
    videoId: 'vid-1',
    title: 'Intro to TypeScript',
    description: 'Learn TS basics',
    tags: ['typescript'],
    channelName: 'Code Academy',
    channelCategory: 'Education',
  },
];

const validLLMJson = JSON.stringify({
  categories: [
    {
      name: 'Programming',
      videoIds: ['vid-1'],
      confidence: 0.9,
    },
  ],
});

describe('AnthropicProvider', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exposes providerId, providerName, and singleton instance', () => {
    const provider = new AnthropicProvider();
    expect(provider.providerId).toBe('anthropic');
    expect(provider.providerName).toBe('Anthropic');
    expect(anthropicProvider).toBeInstanceOf(AnthropicProvider);
  });

  it('returns empty categorization result immediately when videos array is empty', async () => {
    const result = await anthropicProvider.categorizeVideos([], {
      apiKey: 'sk-ant-test',
      model: 'claude-3-5-sonnet-latest',
    });

    expect(result).toEqual({
      categories: [],
      failedVideoIds: [],
      failedVideos: [],
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends properly formatted request with API key and default config, then parses response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        content: [
          { type: 'thinking', text: 'internal thoughts' },
          { type: 'text', text: validLLMJson },
        ],
        stop_reason: 'end_turn',
      }),
    });

    const result = await anthropicProvider.categorizeVideos(mockVideos, {
      apiKey: 'sk-ant-key-123',
      model: 'claude-3-5-haiku-latest',
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      'x-api-key': 'sk-ant-key-123',
      'anthropic-version': '2023-06-01',
    });

    const parsedBody = JSON.parse(options.body);
    expect(parsedBody.model).toBe('claude-3-5-haiku-latest');
    expect(typeof parsedBody.system).toBe('string');
    expect(parsedBody.system.length).toBeGreaterThan(0);
    expect(parsedBody.messages).toHaveLength(1);
    expect(parsedBody.messages[0].role).toBe('user');
    expect(parsedBody.messages[0].content).toContain('Intro to TypeScript');
    expect(parsedBody.temperature).toBe(DEFAULT_LLM_CONFIG.temperature);
    expect(parsedBody.max_tokens).toBe(DEFAULT_LLM_CONFIG.maxTokens);

    expect(result.categories).toHaveLength(1);
    expect(result.categories[0].name).toBe('Programming');
    expect(result.categories[0].videoIds).toEqual(['vid-1']);
  });

  it('overrides default config with custom temperature and maxTokens when provided', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'text', text: validLLMJson }],
        stop_reason: 'end_turn',
      }),
    });

    await anthropicProvider.categorizeVideos(
      mockVideos,
      { apiKey: 'sk-ant', model: 'claude-3-5-sonnet' },
      { temperature: 0.7, maxTokens: 8192 },
    );

    const [, options] = (global.fetch as jest.Mock).mock.calls[0];
    const parsedBody = JSON.parse(options.body);
    expect(parsedBody.temperature).toBe(0.7);
    expect(parsedBody.max_tokens).toBe(8192);
  });

  it('throws LLMProviderError with kind="auth" on 401 and 403 responses', async () => {
    for (const status of [401, 403]) {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ error: { message: 'Invalid API key' } }),
      });

      await expect(
        anthropicProvider.categorizeVideos(mockVideos, {
          apiKey: 'bad-key',
          model: 'claude-3',
        }),
      ).rejects.toMatchObject({
        name: 'LLMProviderError',
        kind: 'auth',
        status,
        message: 'Anthropic categorization failed: Invalid API key',
      });
    }
  });

  it('throws LLMProviderError with kind="rate_limit" on 429 response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Rate limit exceeded' } }),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toMatchObject({
      name: 'LLMProviderError',
      kind: 'rate_limit',
      status: 429,
      message: 'Anthropic categorization failed: Rate limit exceeded',
    });
  });

  it('falls back to default status message when error JSON parsing fails or error.message is missing', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => Promise.reject(new Error('Invalid JSON')),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toEqual(
      new LLMProviderError(
        'Anthropic categorization failed: Anthropic API error: 500',
        'unavailable',
        500,
      ),
    );
  });

  it('throws wrapped error when content array is missing or empty', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ content: [] }),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow(
      'Anthropic categorization failed: Anthropic returned empty response',
    );

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow(
      'Anthropic categorization failed: Anthropic returned empty response',
    );
  });

  it('throws wrapped error when no text content block or empty text is returned', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'tool_use', text: '' }],
      }),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow(
      'Anthropic categorization failed: Anthropic returned no text content',
    );

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'text', text: '' }],
      }),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow(
      'Anthropic categorization failed: Anthropic returned no text content',
    );
  });

  it('rethrows LLMResponseParseError without wrapping when response JSON is invalid', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'text', text: 'not valid json at all' }],
      }),
    });

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow(LLMResponseParseError);
  });

  it('handles non-Error thrown values with "Unknown error" fallback', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce('string rejection');

    await expect(
      anthropicProvider.categorizeVideos(mockVideos, {
        apiKey: 'sk-ant',
        model: 'claude-3',
      }),
    ).rejects.toThrow('Anthropic categorization failed: Unknown error');
  });
});
