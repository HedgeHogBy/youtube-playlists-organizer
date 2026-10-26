// Token estimation utilities
// Requirements: 4.1, 4.5

import { type VideoMetadata, type TokenEstimate } from './types';
import llmConfig from './llm-config.json';

// Default cost threshold in USD - requires user confirmation when exceeded
export const DEFAULT_COST_THRESHOLD_USD = 1.0;

// Types for LLM configuration
export interface LLMModelConfig {
  name: string;
  /** Identifier sent to the vendor API (may differ from the catalog key) */
  apiModelId: string;
  inputCostPer1M: number;
  outputCostPer1M: number;
  maxContextTokens: number;
  notes: string;
}

export interface LLMProviderConfig {
  name: string;
  models: Record<string, LLMModelConfig>;
}

export interface LLMTierCandidate {
  provider: string;
  model: string;
}

export interface LLMTierConfig {
  label: string;
  description: string;
  /** Ordered list of provider/model candidates (first configured wins) */
  candidates: LLMTierCandidate[];
}

export interface LLMConfig {
  providers: Record<string, LLMProviderConfig>;
  tiers: Record<string, LLMTierConfig>;
  defaults: {
    tier: string;
    estimatedOutputTokensPerVideo: number;
    charsPerToken: number;
  };
}

// Type assertion for the imported JSON
const config: LLMConfig = llmConfig as LLMConfig;

/**
 * Returns the full LLM configuration (providers, tiers, defaults).
 */
export function getLLMConfig(): LLMConfig {
  return config;
}

/**
 * Gets the list of available LLM providers.
 */
export function getAvailableProviders(): string[] {
  return Object.keys(config.providers);
}

/**
 * Gets the list of available models for a given provider.
 */
export function getAvailableModels(provider: string): string[] {
  const providerConfig = config.providers[provider];
  if (!providerConfig) {
    return [];
  }
  return Object.keys(providerConfig.models);
}

/**
 * Gets the configuration for a specific model.
 */
export function getModelConfig(
  provider: string,
  model: string,
): LLMModelConfig | null {
  const providerConfig = config.providers[provider];
  if (!providerConfig) {
    return null;
  }
  return providerConfig.models[model] || null;
}

/**
 * Gets the default provider and model: the first candidate of the default tier.
 * Used only for provider-agnostic estimates; real analyses use the resolved tier model.
 */
export function getDefaultModel(): { provider: string; model: string } {
  const tier = config.tiers[config.defaults.tier];
  const first = tier?.candidates[0];
  return {
    provider: first?.provider ?? 'google',
    model: first?.model ?? 'gemini-3.8-flash',
  };
}

/**
 * Gets all available models with their full configuration.
 */
export function getAllModels(): Array<{
  provider: string;
  providerName: string;
  model: string;
  config: LLMModelConfig;
}> {
  const models: Array<{
    provider: string;
    providerName: string;
    model: string;
    config: LLMModelConfig;
  }> = [];

  for (const [providerId, providerConfig] of Object.entries(config.providers)) {
    for (const [modelId, modelConfig] of Object.entries(
      providerConfig.models,
    )) {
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

/**
 * Estimates the number of tokens for a given text string.
 * Uses a simple character-based approximation.
 */
export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / config.defaults.charsPerToken);
}

/**
 * Calculates the token count for a single VideoMetadata object.
 * Includes all text fields that would be sent to the LLM for analysis.
 */
export function calculateVideoTokens(video: VideoMetadata): number {
  let totalChars = 0;

  // Core fields
  totalChars += video.title?.length || 0;
  totalChars += video.description?.length || 0;
  totalChars += video.channelName?.length || 0;
  totalChars += video.channelCategory?.length || 0;

  // Tags (joined with commas)
  if (video.tags && video.tags.length > 0) {
    totalChars += video.tags.join(', ').length;
  }

  // Optional fields
  if (video.captions) {
    totalChars += video.captions.length;
  }

  if (video.chapterTitles && video.chapterTitles.length > 0) {
    totalChars += video.chapterTitles.join(', ').length;
  }

  // Add overhead for JSON structure and prompt template (~200 tokens)
  const structureOverhead = 200 * config.defaults.charsPerToken;

  return Math.ceil(
    (totalChars + structureOverhead) / config.defaults.charsPerToken,
  );
}

/**
 * Estimates token usage and cost for analyzing a batch of videos.
 * Returns a TokenEstimate with total tokens, cost in USD, and averages.
 *
 * Requirements: 4.1 - Calculate and display estimated token usage and approximate cost in USD
 *
 * @param videos - Array of VideoMetadata objects to analyze
 * @param provider - LLM provider (defaults to config default)
 * @param model - LLM model (defaults to config default)
 */
export function estimateTokens(
  videos: VideoMetadata[],
  provider?: string,
  model?: string,
): TokenEstimate {
  if (!videos || videos.length === 0) {
    return {
      totalTokens: 0,
      estimatedCostUsd: 0,
      videosCount: 0,
      avgTokensPerVideo: 0,
    };
  }

  // Get model configuration
  const selectedProvider = provider || getDefaultModel().provider;
  const selectedModel = model || getDefaultModel().model;
  const modelConfig = getModelConfig(selectedProvider, selectedModel);

  // Fall back to default if model not found
  const inputCostPer1M = modelConfig?.inputCostPer1M ?? 0.15;
  const outputCostPer1M = modelConfig?.outputCostPer1M ?? 0.6;

  // Calculate input tokens for all videos
  const inputTokens = videos.reduce(
    (sum, video) => sum + calculateVideoTokens(video),
    0,
  );

  // Estimate output tokens (categorization response)
  const outputTokens =
    videos.length * config.defaults.estimatedOutputTokensPerVideo;

  // Total tokens (input + output)
  const totalTokens = inputTokens + outputTokens;

  // Calculate cost
  const inputCost = (inputTokens / 1_000_000) * inputCostPer1M;
  const outputCost = (outputTokens / 1_000_000) * outputCostPer1M;
  const estimatedCostUsd = inputCost + outputCost;

  return {
    totalTokens,
    estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000, // Round to 4 decimal places
    videosCount: videos.length,
    avgTokensPerVideo: Math.round(totalTokens / videos.length),
  };
}

/**
 * Estimates token usage and cost with detailed breakdown by model.
 * Useful for comparing costs across different LLM providers.
 */
export function estimateTokensWithBreakdown(
  videos: VideoMetadata[],
  provider?: string,
  model?: string,
): TokenEstimate & {
  inputTokens: number;
  outputTokens: number;
  inputCostUsd: number;
  outputCostUsd: number;
  provider: string;
  model: string;
} {
  const selectedProvider = provider || getDefaultModel().provider;
  const selectedModel = model || getDefaultModel().model;
  const modelConfig = getModelConfig(selectedProvider, selectedModel);

  const inputCostPer1M = modelConfig?.inputCostPer1M ?? 0.15;
  const outputCostPer1M = modelConfig?.outputCostPer1M ?? 0.6;

  const inputTokens = videos.reduce(
    (sum, video) => sum + calculateVideoTokens(video),
    0,
  );
  const outputTokens =
    videos.length * config.defaults.estimatedOutputTokensPerVideo;
  const totalTokens = inputTokens + outputTokens;

  const inputCostUsd = (inputTokens / 1_000_000) * inputCostPer1M;
  const outputCostUsd = (outputTokens / 1_000_000) * outputCostPer1M;
  const estimatedCostUsd = inputCostUsd + outputCostUsd;

  return {
    totalTokens,
    estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
    videosCount: videos.length,
    avgTokensPerVideo:
      videos.length > 0 ? Math.round(totalTokens / videos.length) : 0,
    inputTokens,
    outputTokens,
    inputCostUsd: Math.round(inputCostUsd * 10000) / 10000,
    outputCostUsd: Math.round(outputCostUsd * 10000) / 10000,
    provider: selectedProvider,
    model: selectedModel,
  };
}

/**
 * Compares cost estimates across all available models.
 */
export function compareModelCosts(videos: VideoMetadata[]): Array<{
  provider: string;
  providerName: string;
  model: string;
  modelName: string;
  estimate: TokenEstimate;
}> {
  const allModels = getAllModels();

  return allModels.map(
    ({ provider, providerName, model, config: modelConfig }) => ({
      provider,
      providerName,
      model,
      modelName: modelConfig.name,
      estimate: estimateTokens(videos, provider, model),
    }),
  );
}

/**
 * Formats the cost estimate for display to users.
 */
export function formatCostEstimate(estimate: TokenEstimate): string {
  if (estimate.estimatedCostUsd === 0) {
    return `~${estimate.totalTokens.toLocaleString()} tokens (Free)`;
  }
  if (estimate.estimatedCostUsd < 0.01) {
    return `~${estimate.totalTokens.toLocaleString()} tokens (< $0.01)`;
  }
  return `~${estimate.totalTokens.toLocaleString()} tokens (~$${estimate.estimatedCostUsd.toFixed(2)})`;
}

/**
 * Formats the cost estimate with model information.
 */
export function formatCostEstimateWithModel(
  estimate: TokenEstimate,
  provider: string,
  model: string,
): string {
  const modelConfig = getModelConfig(provider, model);
  const modelName = modelConfig?.name || model;
  const costStr = formatCostEstimate(estimate);
  return `${modelName}: ${costStr}`;
}

// ============================================
// Cost Threshold Confirmation Logic
// Requirements: 4.5
// ============================================

/**
 * Result of checking if cost exceeds threshold
 */
export interface CostThresholdResult {
  /** Whether the estimated cost exceeds the threshold */
  exceedsThreshold: boolean;
  /** The estimated cost in USD */
  estimatedCostUsd: number;
  /** The threshold value in USD */
  thresholdUsd: number;
  /** Whether user confirmation is required before proceeding */
  requiresConfirmation: boolean;
}

/**
 * Checks if the estimated cost exceeds the predefined threshold.
 *
 * Requirements: 4.5 - WHEN cost exceeds predefined threshold THEN the system
 * SHALL require explicit user confirmation before proceeding
 *
 * @param estimate - The token estimate containing the estimated cost
 * @param thresholdUsd - Optional custom threshold (defaults to DEFAULT_COST_THRESHOLD_USD)
 * @returns CostThresholdResult indicating if confirmation is required
 */
export function checkCostThreshold(
  estimate: TokenEstimate,
  thresholdUsd: number = DEFAULT_COST_THRESHOLD_USD,
): CostThresholdResult {
  const exceedsThreshold = estimate.estimatedCostUsd > thresholdUsd;

  return {
    exceedsThreshold,
    estimatedCostUsd: estimate.estimatedCostUsd,
    thresholdUsd,
    requiresConfirmation: exceedsThreshold,
  };
}

/**
 * Checks if the cost for analyzing videos exceeds the threshold.
 * Convenience function that combines token estimation and threshold check.
 *
 * @param videos - Array of VideoMetadata objects to analyze
 * @param thresholdUsd - Optional custom threshold (defaults to DEFAULT_COST_THRESHOLD_USD)
 * @param provider - LLM provider (defaults to config default)
 * @param model - LLM model (defaults to config default)
 * @returns CostThresholdResult indicating if confirmation is required
 */
export function checkVideosCostThreshold(
  videos: VideoMetadata[],
  thresholdUsd: number = DEFAULT_COST_THRESHOLD_USD,
  provider?: string,
  model?: string,
): CostThresholdResult {
  const estimate = estimateTokens(videos, provider, model);
  return checkCostThreshold(estimate, thresholdUsd);
}

/**
 * Validates that user has confirmed when cost exceeds threshold.
 * Returns true if proceeding is allowed, false if confirmation is still required.
 *
 * @param estimate - The token estimate containing the estimated cost
 * @param userConfirmed - Whether the user has explicitly confirmed
 * @param thresholdUsd - Optional custom threshold (defaults to DEFAULT_COST_THRESHOLD_USD)
 * @returns true if proceeding is allowed, false if confirmation is required but not given
 */
export function canProceedWithCost(
  estimate: TokenEstimate,
  userConfirmed: boolean,
  thresholdUsd: number = DEFAULT_COST_THRESHOLD_USD,
): boolean {
  const thresholdResult = checkCostThreshold(estimate, thresholdUsd);

  // If cost doesn't exceed threshold, always allow proceeding
  if (!thresholdResult.requiresConfirmation) {
    return true;
  }

  // If cost exceeds threshold, require explicit confirmation
  return userConfirmed;
}

/**
 * Formats a cost threshold message for display to users.
 *
 * @param result - The cost threshold check result
 * @returns A user-friendly message about the cost and confirmation requirement
 */
export function formatCostThresholdMessage(
  result: CostThresholdResult,
): string {
  if (!result.exceedsThreshold) {
    return `Estimated cost: $${result.estimatedCostUsd.toFixed(4)} (within $${result.thresholdUsd.toFixed(2)} threshold)`;
  }

  return `Estimated cost: $${result.estimatedCostUsd.toFixed(4)} exceeds $${result.thresholdUsd.toFixed(2)} threshold. Please confirm to proceed.`;
}

/**
 * Estimates token usage and cost for a specific provider/model from the catalog.
 * Managed-tier variant: callers must pass an explicit provider and model.
 */
export function estimateTokensForModel(
  videos: VideoMetadata[],
  provider: string,
  model: string,
): TokenEstimate {
  return estimateTokens(videos, provider, model);
}

/**
 * Estimates token usage and cost for a resolved tier (uses that tier's resolved model pricing).
 */
export function estimateTokensForTier(
  videos: VideoMetadata[],
  resolvedTier: { providerId: string; model: string },
): TokenEstimate {
  return estimateTokens(videos, resolvedTier.providerId, resolvedTier.model);
}
