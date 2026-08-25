"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LLMResponseParseError = void 0;
exports.extractJsonFromResponse = extractJsonFromResponse;
exports.parseRawCategories = parseRawCategories;
exports.validateAndTransformCategories = validateAndTransformCategories;
exports.parseLLMResponse = parseLLMResponse;
exports.validateCategorizationResult = validateCategorizationResult;
const types_1 = require("./types");
class LLMResponseParseError extends Error {
    rawResponse;
    cause;
    constructor(message, rawResponse, cause) {
        super(message);
        this.rawResponse = rawResponse;
        this.cause = cause;
        this.name = 'LLMResponseParseError';
    }
}
exports.LLMResponseParseError = LLMResponseParseError;
function extractJsonFromResponse(response) {
    const jsonBlockMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonBlockMatch) {
        return jsonBlockMatch[1].trim();
    }
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        return jsonMatch[0];
    }
    return response.trim();
}
function parseRawCategories(response) {
    const jsonStr = extractJsonFromResponse(response);
    let parsed;
    try {
        parsed = JSON.parse(jsonStr);
    }
    catch (error) {
        throw new LLMResponseParseError('Failed to parse LLM response as JSON', response, error instanceof Error ? error : undefined);
    }
    let categories;
    if (Array.isArray(parsed)) {
        categories = parsed;
    }
    else if (typeof parsed === 'object' && parsed !== null) {
        const obj = parsed;
        if (Array.isArray(obj.categories)) {
            categories = obj.categories;
        }
        else {
            throw new LLMResponseParseError('LLM response does not contain a categories array', response);
        }
    }
    else {
        throw new LLMResponseParseError('LLM response is not a valid object or array', response);
    }
    return categories.map((cat, index) => {
        if (typeof cat !== 'object' || cat === null) {
            throw new LLMResponseParseError(`Category at index ${index} is not an object`, response);
        }
        const catObj = cat;
        if (typeof catObj.name !== 'string' || !catObj.name.trim()) {
            throw new LLMResponseParseError(`Category at index ${index} has invalid or missing name`, response);
        }
        if (!Array.isArray(catObj.videoIds)) {
            throw new LLMResponseParseError(`Category at index ${index} has invalid or missing videoIds array`, response);
        }
        const videoIds = catObj.videoIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
        let confidence = 0.8;
        if (typeof catObj.confidence === 'number') {
            confidence = Math.max(0, Math.min(1, catObj.confidence));
        }
        return {
            name: catObj.name.trim(),
            videoIds,
            confidence,
        };
    });
}
function generateCategoryId() {
    return `cat-${Date.now()}-${crypto.randomUUID()}`;
}
function validateAndTransformCategories(rawCategories, inputVideos, existingPlaylists) {
    const inputVideoMap = new Map(inputVideos.map((v) => [v.videoId, v]));
    const inputVideoIds = new Set(inputVideos.map((v) => v.videoId));
    const assignedVideoIds = new Set();
    const categories = [];
    const limitedCategories = rawCategories.slice(0, types_1.MAX_CATEGORIES_PER_BATCH);
    for (const raw of limitedCategories) {
        const validVideoIds = raw.videoIds.filter((id) => {
            if (!inputVideoIds.has(id)) {
                return false;
            }
            if (assignedVideoIds.has(id)) {
                return false;
            }
            return true;
        });
        if (validVideoIds.length === 0) {
            continue;
        }
        validVideoIds.forEach((id) => assignedVideoIds.add(id));
        let matchingPlaylistId;
        if (existingPlaylists) {
            const normalizedName = raw.name.toLowerCase().trim();
            const match = existingPlaylists.find((p) => p.title.toLowerCase().trim() === normalizedName);
            if (match) {
                matchingPlaylistId = match.id;
            }
        }
        categories.push({
            id: generateCategoryId(),
            name: raw.name,
            videoIds: validVideoIds,
            matchingPlaylistId,
            confidence: raw.confidence ?? 0.8,
        });
    }
    const failedVideoIds = Array.from(inputVideoIds).filter((id) => !assignedVideoIds.has(id));
    const failedVideos = failedVideoIds.map((videoId) => {
        const video = inputVideoMap.get(videoId);
        return {
            videoId,
            title: video?.title ?? 'Unknown Video',
            reason: 'Video was not assigned to any category by the LLM analysis',
            retryable: true,
            failedAt: new Date().toISOString(),
        };
    });
    return { categories, failedVideoIds, failedVideos };
}
function parseLLMResponse(response, inputVideos, existingPlaylists) {
    const rawCategories = parseRawCategories(response);
    const { categories, failedVideoIds, failedVideos } = validateAndTransformCategories(rawCategories, inputVideos, existingPlaylists);
    return {
        categories,
        failedVideoIds,
        failedVideos,
        rawResponse: response,
    };
}
function validateCategorizationResult(result) {
    const errors = [];
    if (result.categories.length > types_1.MAX_CATEGORIES_PER_BATCH) {
        errors.push(`Too many categories: ${result.categories.length} (max: ${types_1.MAX_CATEGORIES_PER_BATCH})`);
    }
    const emptyCategories = result.categories.filter((c) => c.videoIds.length === 0);
    if (emptyCategories.length > 0) {
        errors.push(`Found ${emptyCategories.length} empty categories: ${emptyCategories.map((c) => c.name).join(', ')}`);
    }
    const allVideoIds = result.categories.flatMap((c) => c.videoIds);
    const duplicates = allVideoIds.filter((id, index) => allVideoIds.indexOf(id) !== index);
    if (duplicates.length > 0) {
        errors.push(`Found duplicate video assignments: ${[...new Set(duplicates)].join(', ')}`);
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
//# sourceMappingURL=response-parser.js.map