// OpenAI LLM Provider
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
import { buildCategorizationMessages } from '../prompt';
import { parseLLMResponse, LLMResponseParseError } from '../response-parser';

/**
 * OpenAI API response structure
 */
interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * OpenAI LLM Provider implementation
 * Uses server-managed OPENAI_API_KEY and tier-resolved model identifier
 */
export class OpenAIProvider implements LLMProvider {
  readonly providerId = 'openai';
  readonly providerName = 'OpenAI';

  private readonly baseUrl = 'https://api.openai.com/v1';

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
    const messages = buildCategorizationMessages(videos);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: mergedConfig.temperature,
          max_tokens: mergedConfig.maxTokens,
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const errorMessage =
          (errorBody as { error?: { message?: string } })?.error?.message ||
          `OpenAI API error: ${response.status}`;
        throw new LLMProviderError(
          errorMessage,
          providerErrorKindFromStatus(response.status),
          response.status,
        );
      }

      const data = (await response.json()) as OpenAIResponse;

      if (!data.choices || data.choices.length === 0) {
        throw new Error('OpenAI returned empty response');
      }

      const content = data.choices[0].message.content;
      if (!content) {
        throw new Error('OpenAI returned empty content');
      }

      return parseLLMResponse(content, videos);
    } catch (error) {
      if (error instanceof LLMResponseParseError) {
        throw error;
      }
      if (error instanceof LLMProviderError) {
        throw new LLMProviderError(
          `OpenAI categorization failed: ${error.message}`,
          error.kind,
          error.status,
        );
      }
      throw new Error(
        `OpenAI categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}

/**
 * Singleton instance
 */
export const openaiProvider = new OpenAIProvider();
