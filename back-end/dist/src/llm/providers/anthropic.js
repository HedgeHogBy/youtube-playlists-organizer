"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.anthropicProvider = exports.AnthropicProvider = void 0;
const types_1 = require("../types");
const prompt_1 = require("../prompt");
const response_parser_1 = require("../response-parser");
class AnthropicProvider {
    providerId = 'anthropic';
    providerName = 'Anthropic';
    baseUrl = 'https://api.anthropic.com/v1';
    defaultModel = 'claude-3-5-haiku-20241022';
    apiVersion = '2023-06-01';
    supportsApiKey(apiKey) {
        return /^sk-ant-[a-zA-Z0-9-]{32,}$/.test(apiKey.trim());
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
        const systemMessage = messages.find((m) => m.role === 'system')?.content || '';
        const userMessages = messages
            .filter((m) => m.role === 'user')
            .map((m) => ({ role: 'user', content: m.content }));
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
                const errorMessage = errorBody?.error?.message ||
                    `Anthropic API error: ${response.status}`;
                throw new Error(errorMessage);
            }
            const data = (await response.json());
            if (!data.content || data.content.length === 0) {
                throw new Error('Anthropic returned empty response');
            }
            const textContent = data.content.find((c) => c.type === 'text');
            if (!textContent?.text) {
                throw new Error('Anthropic returned no text content');
            }
            return (0, response_parser_1.parseLLMResponse)(textContent.text, videos);
        }
        catch (error) {
            if (error instanceof response_parser_1.LLMResponseParseError) {
                throw error;
            }
            throw new Error(`Anthropic categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
}
exports.AnthropicProvider = AnthropicProvider;
exports.anthropicProvider = new AnthropicProvider();
//# sourceMappingURL=anthropic.js.map