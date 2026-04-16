// OpenAI LLM Provider
// Requirements: 5.1, 5.2, 5.3, 5.7

import type { VideoMetadata } from '../../types';
import type { 
  LLMProvider, 
  LLMCategorizationConfig, 
  CategorizationResult 
} from '../types';
import { DEFAULT_LLM_CONFIG } from '../types';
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
 * Supports both sk- and sk-proj- API key formats
 */
export class OpenAIProvider implements LLMProvider {
  readonly providerId = 'openai';
  readonly providerName = 'OpenAI';
  
  private readonly baseUrl = 'https://api.openai.com/v1';
  private readonly defaultModel = 'gpt-4o-mini';

  supportsApiKey(apiKey: string): boolean {
    return /^sk-(?:proj-)?[a-zA-Z0-9]{32,}$/.test(apiKey.trim());
  }

  async categorizeVideos(
    videos: VideoMetadata[],
    apiKey: string,
    config?: LLMCategorizationConfig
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
          'Authorization': `Bearer ${apiKey.trim()}`,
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
        const errorMessage = (errorBody as { error?: { message?: string } })?.error?.message 
          || `OpenAI API error: ${response.status}`;
        throw new Error(errorMessage);
      }

      const data = await response.json() as OpenAIResponse;
      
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
      throw new Error(
        `OpenAI categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}

/**
 * Singleton instance
 */
export const openaiProvider = new OpenAIProvider();
