// Anthropic (Claude) LLM Provider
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
 * Anthropic API response structure
 */
interface AnthropicResponse {
  content: Array<{
    type: string;
    text: string;
  }>;
  stop_reason: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
  };
}

/**
 * Anthropic (Claude) LLM Provider implementation
 */
export class AnthropicProvider implements LLMProvider {
  readonly providerId = 'anthropic';
  readonly providerName = 'Anthropic';

  private readonly baseUrl = 'https://api.anthropic.com/v1';
  private readonly apiVersion = '2023-06-01';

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

    // Anthropic uses a different message format
    const systemMessage =
      messages.find((m) => m.role === 'system')?.content || '';
    const userMessages = messages
      .filter((m) => m.role === 'user')
      .map((m) => ({ role: 'user' as const, content: m.content }));

    try {
      const response = await fetch(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey.trim(),
          'anthropic-version': this.apiVersion,
        },
        body: JSON.stringify({
          model,
          system: systemMessage,
          messages: userMessages,
          temperature: mergedConfig.temperature,
          max_tokens: mergedConfig.maxTokens,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const errorMessage =
          (errorBody as { error?: { message?: string } })?.error?.message ||
          `Anthropic API error: ${response.status}`;
        throw new LLMProviderError(
          errorMessage,
          providerErrorKindFromStatus(response.status),
          response.status,
        );
      }

      const data = (await response.json()) as AnthropicResponse;

      if (!data.content || data.content.length === 0) {
        throw new Error('Anthropic returned empty response');
      }

      const textContent = data.content.find((c) => c.type === 'text');
      if (!textContent?.text) {
        throw new Error('Anthropic returned no text content');
      }

      return parseLLMResponse(textContent.text, videos);
    } catch (error) {
      if (error instanceof LLMResponseParseError) {
        throw error;
      }
      if (error instanceof LLMProviderError) {
        throw new LLMProviderError(
          `Anthropic categorization failed: ${error.message}`,
          error.kind,
          error.status,
        );
      }
      throw new Error(
        `Anthropic categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}

/**
 * Singleton instance
 */
export const anthropicProvider = new AnthropicProvider();
