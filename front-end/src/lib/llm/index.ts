// LLM Module Index
// Requirements: 5.1, 5.2, 5.3, 5.6, 5.7

// Main service exports
export {
  categorizeVideos,
  getProviderById,
  getAllProviders,
  detectProviderForApiKey,
  validateCategorizationResult,
  matchCategoriesToPlaylists,
  findMatchingPlaylist,
  MAX_CATEGORIES_PER_BATCH,
} from './service';

// Type exports
export type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  RawCategory,
  CategorizeVideosOptions,
} from './service';

// Provider exports (for direct access if needed)
export {
  openaiProvider,
  googleProvider,
  anthropicProvider,
  groqProvider,
} from './providers';

// Prompt utilities (for testing/debugging)
export {
  buildCategorizationPrompt,
  buildCategorizationMessages,
  formatVideoForPrompt,
  CATEGORIZATION_SYSTEM_PROMPT,
} from './prompt';

// Response parser exports (for testing)
export {
  parseLLMResponse,
  parseRawCategories,
  extractJsonFromResponse,
  validateAndTransformCategories,
  LLMResponseParseError,
} from './response-parser';

// Analysis failure handling exports (Requirements: 5.6)
export {
  analyzeVideosWithFailureHandling,
  createFailedVideo,
  createVideoForManualReview,
  convertToManualReview,
  mergeCategorizationResults,
  isRetryableFailure,
  determineFailureReason,
  getUncategorizedVideos,
  getRetryableFailedVideos,
} from './analysis-failure-handler';

export type {
  AnalysisFailureReason,
  BatchAnalysisConfig,
  BatchAnalysisResult,
} from './analysis-failure-handler';
