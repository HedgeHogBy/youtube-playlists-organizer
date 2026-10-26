// Google (Gemini) LLM Provider
// Requirements: 5.1, 5.2, 5.3, 5.7

import type { VideoMetadata } from '../../types';
import type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  LLMInvocation,
} from '../types';
import {
  DEFAULT_LLM_CONFIG,
  LLMProviderError,
  providerErrorKindFromStatus,
} from '../types';
import {
  CATEGORIZATION_SYSTEM_PROMPT,
  buildCategorizationPrompt,
} from '../prompt';
import { parseLLMResponse, LLMResponseParseError } from '../response-parser';

/**
 * Google Gemini API response structure
 */
interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
    };
    finishReason: string;
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

/**
 * Google (Gemini) LLM Provider implementation
 */
export class GoogleProvider implements LLMProvider {
  readonly providerId = 'google';
  readonly providerName = 'Google';

  private readonly baseUrl = 'https://generativelanguage.googleapis.com/v1beta';

  async categorizeVideos(
    videos: VideoMetadata[],
    invocation: LLMInvocation,
    config?: LLMCategorizationConfig,
  ): Promise<CategorizationResult> {
    if (videos.length === 0) {
      return {
        categories: [],
        failedVideoIds: [],
        failedVideos: [],
      };
    }

    const { apiKey, model } = invocation;
    const mergedConfig = { ...DEFAULT_LLM_CONFIG, ...config };
    const userPrompt = buildCategorizationPrompt(videos);

    try {
      const response = await fetch(
        `${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            // Header (not query string) so the credential never appears in URLs/logs
            'x-goog-api-key': apiKey.trim(),
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: CATEGORIZATION_SYSTEM_PROMPT }],
            },
            contents: [
              {
                parts: [{ text: userPrompt }],
              },
            ],
            generationConfig: {
              temperature: mergedConfig.temperature,
              maxOutputTokens: mergedConfig.maxTokens,
              responseMimeType: 'application/json',
            },
          }),
        },
      );

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const errorMessage =
          (errorBody as { error?: { message?: string } })?.error?.message ||
          `Google API error: ${response.status}`;
        throw new LLMProviderError(
          errorMessage,
          providerErrorKindFromStatus(response.status),
          response.status,
        );
      }

      const data = (await response.json()) as GeminiResponse;

      if (!data.candidates || data.candidates.length === 0) {
        throw new Error('Google returned empty response');
      }

      const content = data.candidates[0].content?.parts?.[0]?.text;
      if (!content) {
        throw new Error('Google returned empty content');
      }

      return parseLLMResponse(content, videos);
    } catch (error) {
      if (error instanceof LLMResponseParseError) {
        throw error;
      }
      if (error instanceof LLMProviderError) {
        throw new LLMProviderError(
          `Google categorization failed: ${error.message}`,
          error.kind,
          error.status,
        );
      }
      throw new Error(
        `Google categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}

/**
 * Singleton instance
 */
export const googleProvider = new GoogleProvider();
