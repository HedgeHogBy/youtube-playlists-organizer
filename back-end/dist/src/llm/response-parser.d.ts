import type { CategorySuggestion, VideoMetadata, FailedVideo } from '../types';
import type { RawCategory, CategorizationResult } from './types';
export declare class LLMResponseParseError extends Error {
    readonly rawResponse: string;
    readonly cause?: Error | undefined;
    constructor(message: string, rawResponse: string, cause?: Error | undefined);
}
export declare function extractJsonFromResponse(response: string): string;
export declare function parseRawCategories(response: string): RawCategory[];
export declare function validateAndTransformCategories(rawCategories: RawCategory[], inputVideos: VideoMetadata[], existingPlaylists?: Array<{
    id: string;
    title: string;
}>): {
    categories: CategorySuggestion[];
    failedVideoIds: string[];
    failedVideos: FailedVideo[];
};
export declare function parseLLMResponse(response: string, inputVideos: VideoMetadata[], existingPlaylists?: Array<{
    id: string;
    title: string;
}>): CategorizationResult;
export declare function validateCategorizationResult(result: CategorizationResult): {
    valid: boolean;
    errors: string[];
};
