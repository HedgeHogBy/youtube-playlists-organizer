"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_CATEGORIES_PER_BATCH = void 0;
exports.getProviderById = getProviderById;
exports.getAllProviders = getAllProviders;
exports.detectProviderForApiKey = detectProviderForApiKey;
exports.categorizeVideos = categorizeVideos;
exports.matchCategoriesToPlaylists = matchCategoriesToPlaylists;
exports.findMatchingPlaylist = findMatchingPlaylist;
exports.validateCategorizationResult = validateCategorizationResult;
const types_1 = require("./types");
const providers_1 = require("./providers");
const providerRegistry = [
    providers_1.openaiProvider,
    providers_1.googleProvider,
    providers_1.anthropicProvider,
];
function getProviderById(providerId) {
    return providerRegistry.find((p) => p.providerId === providerId) || null;
}
function getAllProviders() {
    return [...providerRegistry];
}
function detectProviderForApiKey(apiKey) {
    for (const provider of providerRegistry) {
        if (provider.supportsApiKey(apiKey)) {
            return provider;
        }
    }
    return null;
}
async function categorizeVideos(videos, options) {
    const { apiKey, providerId, config, existingPlaylists } = options;
    let provider = null;
    if (providerId) {
        provider = getProviderById(providerId);
        if (!provider) {
            throw new Error(`Unknown provider: ${providerId}`);
        }
    }
    else {
        provider = detectProviderForApiKey(apiKey);
        if (!provider) {
            throw new Error('Could not detect LLM provider from API key. ' +
                'Supported formats: OpenAI (sk-...), Google (AIza...), Anthropic (sk-ant-...)');
        }
    }
    if (!provider.supportsApiKey(apiKey)) {
        throw new Error(`API key format does not match ${provider.providerName} expected format`);
    }
    if (videos.length === 0) {
        return {
            categories: [],
            failedVideoIds: [],
            failedVideos: [],
        };
    }
    const mergedConfig = {
        ...config,
        maxCategories: Math.min(config?.maxCategories ?? types_1.MAX_CATEGORIES_PER_BATCH, types_1.MAX_CATEGORIES_PER_BATCH),
    };
    const result = await provider.categorizeVideos(videos, apiKey, mergedConfig);
    if (existingPlaylists && existingPlaylists.length > 0) {
        result.categories = matchCategoriesToPlaylists(result.categories, existingPlaylists);
    }
    if (result.categories.length > types_1.MAX_CATEGORIES_PER_BATCH) {
        result.categories = result.categories.slice(0, types_1.MAX_CATEGORIES_PER_BATCH);
    }
    return result;
}
function matchCategoriesToPlaylists(categories, existingPlaylists) {
    return categories.map((category) => {
        const matchingPlaylist = findMatchingPlaylist(category.name, existingPlaylists);
        if (matchingPlaylist && !category.matchingPlaylistId) {
            return {
                ...category,
                matchingPlaylistId: matchingPlaylist.id,
            };
        }
        return category;
    });
}
function findMatchingPlaylist(categoryName, playlists) {
    const normalizedName = categoryName.toLowerCase().trim();
    return (playlists.find((p) => p.title.toLowerCase().trim() === normalizedName) ||
        null);
}
function validateCategorizationResult(result) {
    const errors = [];
    if (result.categories.length > types_1.MAX_CATEGORIES_PER_BATCH) {
        errors.push(`Too many categories: ${result.categories.length} (max: ${types_1.MAX_CATEGORIES_PER_BATCH})`);
    }
    const emptyCategories = result.categories.filter((c) => c.videoIds.length === 0);
    if (emptyCategories.length > 0) {
        errors.push(`Found ${emptyCategories.length} empty categories`);
    }
    const allVideoIds = result.categories.flatMap((c) => c.videoIds);
    const seen = new Set();
    const duplicates = [];
    for (const id of allVideoIds) {
        if (seen.has(id)) {
            duplicates.push(id);
        }
        seen.add(id);
    }
    if (duplicates.length > 0) {
        const uniqueDuplicates = Array.from(new Set(duplicates));
        errors.push(`Found duplicate video assignments: ${uniqueDuplicates.join(', ')}`);
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
var types_2 = require("./types");
Object.defineProperty(exports, "MAX_CATEGORIES_PER_BATCH", { enumerable: true, get: function () { return types_2.MAX_CATEGORIES_PER_BATCH; } });
//# sourceMappingURL=service.js.map