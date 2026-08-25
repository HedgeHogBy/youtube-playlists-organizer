"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_COST_THRESHOLD_USD = void 0;
exports.getAvailableProviders = getAvailableProviders;
exports.getAvailableModels = getAvailableModels;
exports.getModelConfig = getModelConfig;
exports.getDefaultModel = getDefaultModel;
exports.getAllModels = getAllModels;
exports.estimateTextTokens = estimateTextTokens;
exports.calculateVideoTokens = calculateVideoTokens;
exports.estimateTokens = estimateTokens;
exports.estimateTokensWithBreakdown = estimateTokensWithBreakdown;
exports.compareModelCosts = compareModelCosts;
exports.formatCostEstimate = formatCostEstimate;
exports.formatCostEstimateWithModel = formatCostEstimateWithModel;
exports.checkCostThreshold = checkCostThreshold;
exports.checkVideosCostThreshold = checkVideosCostThreshold;
exports.canProceedWithCost = canProceedWithCost;
exports.formatCostThresholdMessage = formatCostThresholdMessage;
const llm_config_json_1 = __importDefault(require("./llm-config.json"));
exports.DEFAULT_COST_THRESHOLD_USD = 1.0;
const config = llm_config_json_1.default;
function getAvailableProviders() {
    return Object.keys(config.providers);
}
function getAvailableModels(provider) {
    const providerConfig = config.providers[provider];
    if (!providerConfig) {
        return [];
    }
    return Object.keys(providerConfig.models);
}
function getModelConfig(provider, model) {
    const providerConfig = config.providers[provider];
    if (!providerConfig) {
        return null;
    }
    return providerConfig.models[model] || null;
}
function getDefaultModel() {
    return {
        provider: config.defaults.provider,
        model: config.defaults.model,
    };
}
function getAllModels() {
    const models = [];
    for (const [providerId, providerConfig] of Object.entries(config.providers)) {
        for (const [modelId, modelConfig] of Object.entries(providerConfig.models)) {
            models.push({
                provider: providerId,
                providerName: providerConfig.name,
                model: modelId,
                config: modelConfig,
            });
        }
    }
    return models;
}
function estimateTextTokens(text) {
    if (!text)
        return 0;
    return Math.ceil(text.length / config.defaults.charsPerToken);
}
function calculateVideoTokens(video) {
    let totalChars = 0;
    totalChars += video.title?.length || 0;
    totalChars += video.description?.length || 0;
    totalChars += video.channelName?.length || 0;
    totalChars += video.channelCategory?.length || 0;
    if (video.tags && video.tags.length > 0) {
        totalChars += video.tags.join(', ').length;
    }
    if (video.captions) {
        totalChars += video.captions.length;
    }
    if (video.chapterTitles && video.chapterTitles.length > 0) {
        totalChars += video.chapterTitles.join(', ').length;
    }
    const structureOverhead = 200 * config.defaults.charsPerToken;
    return Math.ceil((totalChars + structureOverhead) / config.defaults.charsPerToken);
}
function estimateTokens(videos, provider, model) {
    if (!videos || videos.length === 0) {
        return {
            totalTokens: 0,
            estimatedCostUsd: 0,
            videosCount: 0,
            avgTokensPerVideo: 0,
        };
    }
    const selectedProvider = provider || config.defaults.provider;
    const selectedModel = model || config.defaults.model;
    const modelConfig = getModelConfig(selectedProvider, selectedModel);
    const inputCostPer1M = modelConfig?.inputCostPer1M ?? 0.15;
    const outputCostPer1M = modelConfig?.outputCostPer1M ?? 0.6;
    const inputTokens = videos.reduce((sum, video) => sum + calculateVideoTokens(video), 0);
    const outputTokens = videos.length * config.defaults.estimatedOutputTokensPerVideo;
    const totalTokens = inputTokens + outputTokens;
    const inputCost = (inputTokens / 1_000_000) * inputCostPer1M;
    const outputCost = (outputTokens / 1_000_000) * outputCostPer1M;
    const estimatedCostUsd = inputCost + outputCost;
    return {
        totalTokens,
        estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
        videosCount: videos.length,
        avgTokensPerVideo: Math.round(totalTokens / videos.length),
    };
}
function estimateTokensWithBreakdown(videos, provider, model) {
    const selectedProvider = provider || config.defaults.provider;
    const selectedModel = model || config.defaults.model;
    const modelConfig = getModelConfig(selectedProvider, selectedModel);
    const inputCostPer1M = modelConfig?.inputCostPer1M ?? 0.15;
    const outputCostPer1M = modelConfig?.outputCostPer1M ?? 0.6;
    const inputTokens = videos.reduce((sum, video) => sum + calculateVideoTokens(video), 0);
    const outputTokens = videos.length * config.defaults.estimatedOutputTokensPerVideo;
    const totalTokens = inputTokens + outputTokens;
    const inputCostUsd = (inputTokens / 1_000_000) * inputCostPer1M;
    const outputCostUsd = (outputTokens / 1_000_000) * outputCostPer1M;
    const estimatedCostUsd = inputCostUsd + outputCostUsd;
    return {
        totalTokens,
        estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
        videosCount: videos.length,
        avgTokensPerVideo: videos.length > 0 ? Math.round(totalTokens / videos.length) : 0,
        inputTokens,
        outputTokens,
        inputCostUsd: Math.round(inputCostUsd * 10000) / 10000,
        outputCostUsd: Math.round(outputCostUsd * 10000) / 10000,
        provider: selectedProvider,
        model: selectedModel,
    };
}
function compareModelCosts(videos) {
    const allModels = getAllModels();
    return allModels.map(({ provider, providerName, model, config: modelConfig }) => ({
        provider,
        providerName,
        model,
        modelName: modelConfig.name,
        estimate: estimateTokens(videos, provider, model),
    }));
}
function formatCostEstimate(estimate) {
    if (estimate.estimatedCostUsd === 0) {
        return `~${estimate.totalTokens.toLocaleString()} tokens (Free)`;
    }
    if (estimate.estimatedCostUsd < 0.01) {
        return `~${estimate.totalTokens.toLocaleString()} tokens (< $0.01)`;
    }
    return `~${estimate.totalTokens.toLocaleString()} tokens (~$${estimate.estimatedCostUsd.toFixed(2)})`;
}
function formatCostEstimateWithModel(estimate, provider, model) {
    const modelConfig = getModelConfig(provider, model);
    const modelName = modelConfig?.name || model;
    const costStr = formatCostEstimate(estimate);
    return `${modelName}: ${costStr}`;
}
function checkCostThreshold(estimate, thresholdUsd = exports.DEFAULT_COST_THRESHOLD_USD) {
    const exceedsThreshold = estimate.estimatedCostUsd > thresholdUsd;
    return {
        exceedsThreshold,
        estimatedCostUsd: estimate.estimatedCostUsd,
        thresholdUsd,
        requiresConfirmation: exceedsThreshold,
    };
}
function checkVideosCostThreshold(videos, thresholdUsd = exports.DEFAULT_COST_THRESHOLD_USD, provider, model) {
    const estimate = estimateTokens(videos, provider, model);
    return checkCostThreshold(estimate, thresholdUsd);
}
function canProceedWithCost(estimate, userConfirmed, thresholdUsd = exports.DEFAULT_COST_THRESHOLD_USD) {
    const thresholdResult = checkCostThreshold(estimate, thresholdUsd);
    if (!thresholdResult.requiresConfirmation) {
        return true;
    }
    return userConfirmed;
}
function formatCostThresholdMessage(result) {
    if (!result.exceedsThreshold) {
        return `Estimated cost: $${result.estimatedCostUsd.toFixed(4)} (within $${result.thresholdUsd.toFixed(2)} threshold)`;
    }
    return `Estimated cost: $${result.estimatedCostUsd.toFixed(4)} exceeds $${result.thresholdUsd.toFixed(2)} threshold. Please confirm to proceed.`;
}
//# sourceMappingURL=tokens.js.map