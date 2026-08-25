"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.googleProvider = exports.GoogleProvider = void 0;
const types_1 = require("../types");
const prompt_1 = require("../prompt");
const response_parser_1 = require("../response-parser");
class GoogleProvider {
    providerId = 'google';
    providerName = 'Google';
    baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    defaultModel = 'gemini-2.5-flash';
    supportsApiKey(apiKey) {
        return /^AIza[a-zA-Z0-9_-]{35}$/.test(apiKey.trim());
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
        const userPrompt = (0, prompt_1.buildCategorizationPrompt)(videos);
        try {
            const response = await fetch(`${this.baseUrl}/models/${this.defaultModel}:generateContent?key=${apiKey.trim()}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{ text: prompt_1.CATEGORIZATION_SYSTEM_PROMPT }],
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
            });
            if (!response.ok) {
                const errorBody = await response.json().catch(() => ({}));
                const errorMessage = errorBody?.error?.message ||
                    `Google API error: ${response.status}`;
                throw new Error(errorMessage);
            }
            const data = (await response.json());
            if (!data.candidates || data.candidates.length === 0) {
                throw new Error('Google returned empty response');
            }
            const content = data.candidates[0].content?.parts?.[0]?.text;
            if (!content) {
                throw new Error('Google returned empty content');
            }
            return (0, response_parser_1.parseLLMResponse)(content, videos);
        }
        catch (error) {
            if (error instanceof response_parser_1.LLMResponseParseError) {
                throw error;
            }
            throw new Error(`Google categorization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
}
exports.GoogleProvider = GoogleProvider;
exports.googleProvider = new GoogleProvider();
//# sourceMappingURL=google.js.map