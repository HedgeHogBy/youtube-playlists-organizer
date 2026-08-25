"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openaiProvider = exports.OpenAIProvider = void 0;
const types_1 = require("../types");
const prompt_1 = require("../prompt");
const response_parser_1 = require("../response-parser");
class OpenAIProvider {
    providerId = 'openai';
    providerName = 'OpenAI';
    baseUrl = 'https://api.openai.com/v1';
    defaultModel = 'gpt-4o-mini';
    supportsApiKey(apiKey) {
        return /^sk-(?:proj-)?[a-zA-Z0-9]{32,}$/.test(apiKey.trim());
    }
    async categorizeVideos(videos, apiKey, config) {
        if (videos.length === 0) {
            return {
                categories: [],
                failedVideoIds: [],
                failedVideos: [],
            };
        }
        const mergedConfig = { ...types_1.DEFAULT_LLM_CONFIG, ...config };
        const messages = (0, prompt_1.buildCategorizationMessages)(videos);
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
                const errorMessage = errorBody?.error?.message ||
                    `OpenAI API error: ${response.status}`;
                throw new Error(errorMessage);
            }
            const data = (await response.json());
            if (!data.choices || data.choices.length === 0) {
                throw new Error('OpenAI returned empty response');
            }
            const content = data.choices[0].message.content;
            if (!content) {
                throw new Error('OpenAI returned empty content');
            }
            return (0, response_parser_1.parseLLMResponse)(content, videos);
        }
        catch (error) {
            if (error instanceof response_parser_1.LLMResponseParseError) {
                throw error;
            }
            throw new Error(`OpenAI categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
}
exports.OpenAIProvider = OpenAIProvider;
exports.openaiProvider = new OpenAIProvider();
//# sourceMappingURL=openai.js.map