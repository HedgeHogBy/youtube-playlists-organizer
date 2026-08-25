import { type VideoMetadata, type TokenEstimate } from './types';
export declare const DEFAULT_COST_THRESHOLD_USD = 1;
export interface LLMModelConfig {
    name: string;
    inputCostPer1M: number;
    outputCostPer1M: number;
    maxContextTokens: number;
    notes: string;
}
export interface LLMProviderConfig {
    name: string;
    models: Record<string, LLMModelConfig>;
}
export interface LLMConfig {
    providers: Record<string, LLMProviderConfig>;
    defaults: {
        provider: string;
        model: string;
        estimatedOutputTokensPerVideo: number;
        charsPerToken: number;
    };
}
export declare function getAvailableProviders(): string[];
export declare function getAvailableModels(provider: string): string[];
export declare function getModelConfig(provider: string, model: string): LLMModelConfig | null;
export declare function getDefaultModel(): {
    provider: string;
    model: string;
};
export declare function getAllModels(): Array<{
    provider: string;
    providerName: string;
    model: string;
    config: LLMModelConfig;
}>;
export declare function estimateTextTokens(text: string): number;
export declare function calculateVideoTokens(video: VideoMetadata): number;
export declare function estimateTokens(videos: VideoMetadata[], provider?: string, model?: string): TokenEstimate;
export declare function estimateTokensWithBreakdown(videos: VideoMetadata[], provider?: string, model?: string): TokenEstimate & {
    inputTokens: number;
    outputTokens: number;
    inputCostUsd: number;
    outputCostUsd: number;
    provider: string;
    model: string;
};
export declare function compareModelCosts(videos: VideoMetadata[]): Array<{
    provider: string;
    providerName: string;
    model: string;
    modelName: string;
    estimate: TokenEstimate;
}>;
export declare function formatCostEstimate(estimate: TokenEstimate): string;
export declare function formatCostEstimateWithModel(estimate: TokenEstimate, provider: string, model: string): string;
export interface CostThresholdResult {
    exceedsThreshold: boolean;
    estimatedCostUsd: number;
    thresholdUsd: number;
    requiresConfirmation: boolean;
}
export declare function checkCostThreshold(estimate: TokenEstimate, thresholdUsd?: number): CostThresholdResult;
export declare function checkVideosCostThreshold(videos: VideoMetadata[], thresholdUsd?: number, provider?: string, model?: string): CostThresholdResult;
export declare function canProceedWithCost(estimate: TokenEstimate, userConfirmed: boolean, thresholdUsd?: number): boolean;
export declare function formatCostThresholdMessage(result: CostThresholdResult): string;
