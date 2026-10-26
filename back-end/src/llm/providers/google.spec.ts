import { GoogleProvider, googleProvider } from './google';
import { parseLLMResponse, LLMResponseParseError } from '../response-parser';
import { DEFAULT_LLM_CONFIG, LLMProviderError } from '../types';
import type { VideoMetadata } from '../../types';

// Mock response-parser
jest.mock('../response-parser', () => ({
  parseLLMResponse: jest.fn(),
  LLMResponseParseError: class LLMResponseParseError extends Error {
    constructor(message: string) {
      super(message);
      this.name = 'LLMResponseParseError';
    }
  },
}));

describe('GoogleProvider', () => {
  const validApiKey = 'AIza' + 'a'.repeat(35);
  const invocation = {
    apiKey: validApiKey,
    model: 'gemini-3.8-flash',
  };

  const mockVideos: VideoMetadata[] = [
    {
      videoId: '1',
      title: 'Video 1',
      description: 'Desc 1',
      tags: ['tag1'],
      channelName: 'Channel 1',
      channelCategory: 'Gaming',
    },
    {
      videoId: '2',
      title: 'Video 2',
      description: 'Desc 2',
      tags: ['tag2'],
      channelName: 'Channel 2',
      channelCategory: 'Music',
    },
  ];

  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('configuration', () => {
    it('exposes providerId, providerName, and singleton instance', () => {
      const provider = new GoogleProvider();
      expect(provider.providerId).toBe('google');
      expect(provider.providerName).toBe('Google');
      expect(googleProvider.providerId).toBe('google');
      expect(googleProvider.providerName).toBe('Google');
    });
  });

  describe('categorizeVideos', () => {
    it('returns empty result when videos array is empty', async () => {
      const result = await googleProvider.categorizeVideos([], invocation);
      expect(result).toEqual({
        categories: [],
        failedVideoIds: [],
        failedVideos: [],
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('successfully categorizes videos using resolved model and x-goog-api-key header', async () => {
      const mockGeminiResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: '{"categories":[]}' }],
            },
            finishReason: 'STOP',
          },
        ],
      };

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => mockGeminiResponse,
      });

      const expectedParsedResult = {
        categories: [
          { id: 'test-cat-1', name: 'Test', videoIds: ['1'], confidence: 0.9 },
        ],
        failedVideoIds: ['2'],
        failedVideos: [
          {
            videoId: '2',
            title: 'Video 2',
            reason: 'Error',
            retryable: true,
            failedAt: '2023-01-01T00:00:00Z',
          },
        ],
        rawResponse: '{"categories":[]}',
      };

      jest.mocked(parseLLMResponse).mockReturnValueOnce(expectedParsedResult);

      const result = await googleProvider.categorizeVideos(
        mockVideos,
        invocation,
      );

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const fetchCallArgs = fetchMock.mock.calls[0];
      const url = fetchCallArgs[0];
      const options = fetchCallArgs[1];

      expect(url).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
      );
      expect(options.method).toBe('POST');
      expect(options.headers).toEqual({
        'Content-Type': 'application/json',
        'x-goog-api-key': validApiKey,
      });

      const body = JSON.parse(options.body);
      expect(body.systemInstruction).toBeDefined();
      expect(body.systemInstruction.parts[0].text).toContain(
        'expert video content analyzer',
      );
      expect(body.contents[0].parts[0].text).toContain('Video ID: 1');
      expect(body.generationConfig.temperature).toBe(
        DEFAULT_LLM_CONFIG.temperature,
      );
      expect(body.generationConfig.maxOutputTokens).toBe(
        DEFAULT_LLM_CONFIG.maxTokens,
      );
      expect(body.generationConfig.responseMimeType).toBe('application/json');

      expect(parseLLMResponse).toHaveBeenCalledWith(
        '{"categories":[]}',
        mockVideos,
      );
      expect(result).toEqual(expectedParsedResult);
    });

    it('merges custom config properly', async () => {
      const mockGeminiResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: '{"categories":[]}' }],
            },
            finishReason: 'STOP',
          },
        ],
      };

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => mockGeminiResponse,
      });

      const parseResult = {
        categories: [],
        failedVideoIds: [],
        failedVideos: [],
      };
      jest.mocked(parseLLMResponse).mockReturnValueOnce(parseResult);

      const customConfig = { temperature: 0.8, maxTokens: 1000 };
      await googleProvider.categorizeVideos(
        mockVideos,
        invocation,
        customConfig,
      );

      const fetchCallArgs = fetchMock.mock.calls[0];
      const options = fetchCallArgs[1];
      const body = JSON.parse(options.body);

      expect(body.generationConfig.temperature).toBe(0.8);
      expect(body.generationConfig.maxOutputTokens).toBe(1000);
    });

    it('throws LLMProviderError with kind="auth" on 401/403 and kind="rate_limit" on 429', async () => {
      for (const status of [401, 403]) {
        fetchMock.mockResolvedValueOnce({
          ok: false,
          status,
          json: async () => ({ error: { message: 'Invalid API Key' } }),
        });

        await expect(
          googleProvider.categorizeVideos(mockVideos, invocation),
        ).rejects.toMatchObject({
          name: 'LLMProviderError',
          kind: 'auth',
          status,
          message: 'Google categorization failed: Invalid API Key',
        });
      }

      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Quota exceeded' } }),
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toMatchObject({
        name: 'LLMProviderError',
        kind: 'rate_limit',
        status: 429,
        message: 'Google categorization failed: Quota exceeded',
      });
    });

    it('throws default error when API response is not ok and parsing error JSON fails', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => Promise.reject(new Error('Invalid JSON')),
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toEqual(
        new LLMProviderError(
          'Google categorization failed: Google API error: 500',
          'unavailable',
          500,
        ),
      );
    });

    it('throws error when response candidates array is empty or missing', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [] }),
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toThrow(
        'Google categorization failed: Google returned empty response',
      );

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toThrow(
        'Google categorization failed: Google returned empty response',
      );
    });

    it('throws error when response content is empty', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '' }] } }],
        }),
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toThrow(
        'Google categorization failed: Google returned empty content',
      );
    });

    it('propagates LLMResponseParseError from parseLLMResponse', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'invalid json' }] } }],
        }),
      });

      const parseError = new (LLMResponseParseError as unknown as new (
        msg: string,
      ) => Error)('Failed to parse');
      jest.mocked(parseLLMResponse).mockImplementationOnce(() => {
        throw parseError;
      });

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toThrow(LLMResponseParseError);
    });

    it('handles non-Error thrown values with "Unknown error" fallback', async () => {
      fetchMock.mockRejectedValueOnce('raw string failure');

      await expect(
        googleProvider.categorizeVideos(mockVideos, invocation),
      ).rejects.toThrow('Google categorization failed: Unknown error');
    });
  });
});
