// Groq LLM Provider
// Requirements: 5.1, 5.2, 5.3, 5.7

import type { VideoMetadata } from '../../types';
import type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
} from '../types';
import { DEFAULT_LLM_CONFIG } from '../types';
import { buildCategorizationMessages } from '../prompt';
import { parseLLMResponse, LLMResponseParseError } from '../response-parser';

/**
 * Groq API response structure (OpenAI-compatible)
 */
interface GroqResponse {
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
 * Groq LLM Provider implementation
 * Uses OpenAI-compatible API format
 */
export class GroqProvider implements LLMProvider {
  readonly providerId = 'groq';
  readonly providerName = 'Groq';

  private readonly baseUrl = 'https://api.groq.com/openai/v1';
  private readonly defaultModel = 'llama-3.1-8b-instant';

  supportsApiKey(apiKey: string): boolean {
    return /^gsk_[a-zA-Z0-9]{32,}$/.test(apiKey.trim());
  }

  async categorizeVideos(
    videos: VideoMetadata[],
    apiKey: string,
    config?: LLMCategorizationConfig,
  ): Promise<CategorizationResult> {
    if (videos.length === 0) {
      return {
        categories: [],
        failedVideoIds: [],
        failedVideos: [],
      };
    }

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
          model: this.defaultModel,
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
          `Groq API error: ${response.status}`;
        throw new Error(errorMessage);
      }

      const data = (await response.json()) as GroqResponse;

      if (!data.choices || data.choices.length === 0) {
        throw new Error('Groq returned empty response');
      }

      const content = data.choices[0].message.content;
      if (!content) {
        throw new Error('Groq returned empty content');
      }

      return parseLLMResponse(content, videos);
    } catch (error) {
      if (error instanceof LLMResponseParseError) {
        throw error;
      }
      throw new Error(
        `Groq categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}

/**
 * Singleton instance
 */
export const groqProvider = new GroqProvider();
