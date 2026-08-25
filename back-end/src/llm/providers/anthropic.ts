// Anthropic (Claude) LLM Provider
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
  private readonly defaultModel = 'claude-3-5-haiku-20241022';
  private readonly apiVersion = '2023-06-01';

  supportsApiKey(apiKey: string): boolean {
    return /^sk-ant-[a-zA-Z0-9-]{32,}$/.test(apiKey.trim());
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
          model: this.defaultModel,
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
        throw new Error(errorMessage);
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
