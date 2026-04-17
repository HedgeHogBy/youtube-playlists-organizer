import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { googleProvider } from './google';
import { parseLLMResponse, LLMResponseParseError } from '../response-parser';
import { DEFAULT_LLM_CONFIG } from '../types';
import type { VideoMetadata } from '../../types';

// Mock response-parser
vi.mock('../response-parser', () => ({
    parseLLMResponse: vi.fn(),
    LLMResponseParseError: class LLMResponseParseError extends Error {
        constructor(message: string) {
            super(message);
            this.name = 'LLMResponseParseError';
        }
    },
}));

describe('GoogleProvider', () => {
    const validApiKey = 'AIza' + 'a'.repeat(35);
    const invalidApiKey = 'invalid-key';

    const mockVideos: VideoMetadata[] = [
        { videoId: '1', title: 'Video 1', description: 'Desc 1', tags: ['tag1'], channelName: 'Channel 1', channelCategory: 'Gaming' },
        { videoId: '2', title: 'Video 2', description: 'Desc 2', tags: ['tag2'], channelName: 'Channel 2', channelCategory: 'Music' }
    ];

    let fetchMock: any;

    beforeEach(() => {
        fetchMock = vi.fn();
        global.fetch = fetchMock;
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('configuration', () => {
        it('has correct providerId', () => {
            expect(googleProvider.providerId).toBe('google');
        });

        it('has correct providerName', () => {
            expect(googleProvider.providerName).toBe('Google');
        });
    });

    describe('supportsApiKey', () => {
        it('returns true for valid keys', () => {
            expect(googleProvider.supportsApiKey(validApiKey)).toBe(true);
            expect(googleProvider.supportsApiKey(' AIza' + 'a'.repeat(35) + ' ')).toBe(true);
        });

        it('returns false for invalid keys', () => {
            expect(googleProvider.supportsApiKey(invalidApiKey)).toBe(false);
            expect(googleProvider.supportsApiKey('')).toBe(false);
            expect(googleProvider.supportsApiKey('AIza' + 'a'.repeat(34))).toBe(false); // Too short
            expect(googleProvider.supportsApiKey('AIza' + 'a'.repeat(36))).toBe(false); // Too long
        });
    });

    describe('categorizeVideos', () => {
        it('returns empty result when videos array is empty', async () => {
            const result = await googleProvider.categorizeVideos([], validApiKey);
            expect(result).toEqual({
                categories: [],
                failedVideoIds: [],
                failedVideos: [],
            });
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('successfully categorizes videos', async () => {
            const mockGeminiResponse = {
                candidates: [
                    {
                        content: {
                            parts: [{ text: '{"categories":[]}' }]
                        },
                        finishReason: 'STOP'
                    }
                ]
            };

            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => mockGeminiResponse
            });

            const expectedParsedResult = {
                categories: [{ id: 'test-cat-1', name: 'Test', videoIds: ['1'], confidence: 0.9 }],
                failedVideoIds: ['2'],
                failedVideos: [{ videoId: '2', title: 'Video 2', reason: 'Error', retryable: true, failedAt: '2023-01-01T00:00:00Z' }],
                rawResponse: '{"categories":[]}'
            };

            vi.mocked(parseLLMResponse).mockReturnValueOnce(expectedParsedResult);

            const result = await googleProvider.categorizeVideos(mockVideos, validApiKey);

            expect(fetchMock).toHaveBeenCalledTimes(1);
            const fetchCallArgs = fetchMock.mock.calls[0];
            const url = fetchCallArgs[0];
            const options = fetchCallArgs[1];

            expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${validApiKey}`);
            expect(options.method).toBe('POST');
            expect(options.headers).toEqual({ 'Content-Type': 'application/json' });

            const body = JSON.parse(options.body);
            expect(body.generationConfig.temperature).toBe(DEFAULT_LLM_CONFIG.temperature);
            expect(body.generationConfig.maxOutputTokens).toBe(DEFAULT_LLM_CONFIG.maxTokens);
            expect(body.generationConfig.responseMimeType).toBe('application/json');

            expect(parseLLMResponse).toHaveBeenCalledWith('{"categories":[]}', mockVideos);
            expect(result).toEqual(expectedParsedResult);
        });

        it('merges custom config properly', async () => {
            const mockGeminiResponse = {
                candidates: [
                    {
                        content: {
                            parts: [{ text: '{"categories":[]}' }]
                        },
                        finishReason: 'STOP'
                    }
                ]
            };

            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => mockGeminiResponse
            });

            const parseResult = { categories: [], failedVideoIds: [], failedVideos: [] };
            vi.mocked(parseLLMResponse).mockReturnValueOnce(parseResult);

            const customConfig = { temperature: 0.8, maxTokens: 1000 };
            await googleProvider.categorizeVideos(mockVideos, validApiKey, customConfig);

            const fetchCallArgs = fetchMock.mock.calls[0];
            const options = fetchCallArgs[1];
            const body = JSON.parse(options.body);

            expect(body.generationConfig.temperature).toBe(0.8);
            expect(body.generationConfig.maxOutputTokens).toBe(1000);
        });

        it('throws error when API response is not ok', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                status: 400,
                json: async () => ({ error: { message: 'Invalid API Key' } })
            });

            await expect(
                googleProvider.categorizeVideos(mockVideos, validApiKey)
            ).rejects.toThrow('Google categorization failed: Invalid API Key');
        });

        it('throws default error when API response is not ok and parsing error JSON fails', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                status: 500,
                json: async () => Promise.reject(new Error('Invalid JSON'))
            });

            await expect(
                googleProvider.categorizeVideos(mockVideos, validApiKey)
            ).rejects.toThrow('Google categorization failed: Google API error: 500');
        });

        it('throws error when response candidates array is empty', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ candidates: [] })
            });

            await expect(
                googleProvider.categorizeVideos(mockVideos, validApiKey)
            ).rejects.toThrow('Google categorization failed: Google returned empty response');
        });

        it('throws error when response content is empty', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    candidates: [{ content: { parts: [{ text: '' }] } }]
                })
            });

            await expect(
                googleProvider.categorizeVideos(mockVideos, validApiKey)
            ).rejects.toThrow('Google categorization failed: Google returned empty content');
        });

        it('propagates LLMResponseParseError from parseLLMResponse', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    candidates: [{ content: { parts: [{ text: 'invalid json' }] } }]
                })
            });

            const parseError = new LLMResponseParseError('Failed to parse', 'invalid json');
            vi.mocked(parseLLMResponse).mockImplementationOnce(() => {
                throw parseError;
            });

            await expect(
                googleProvider.categorizeVideos(mockVideos, validApiKey)
            ).rejects.toThrow(LLMResponseParseError);
        });
    });
});
