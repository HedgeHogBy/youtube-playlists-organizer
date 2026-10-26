// LLM Module Index
// Requirements: 5.1, 5.2, 5.3, 5.6, 5.7

// Main service exports
export {
  categorizeVideos,
  getProviderById,
  getAllProviders,
  validateCategorizationResult,
  matchCategoriesToPlaylists,
  findMatchingPlaylist,
  MAX_CATEGORIES_PER_BATCH,
  TierUnavailableError,
  LLMProviderError,
} from './service';

// Tier catalog & resolver exports
export {
  TIER_IDS,
  resolveTier,
  getTierAvailability,
  isTierId,
  getTierCatalog,
  getDefaultTier,
  validateTierCatalog,
  getProviderStrategy,
} from './tiers';

export type {
  TierId,
  ResolvedTier,
  TierAvailability,
} from './tiers';

// Server configuration exports
export {
  PROVIDER_ENV_VARS,
  getProviderCredential,
  getConfiguredProviders,
  getConfiguredCredentialValues,
  isMockMode,
  getMaxVideosPerAnalysis,
} from './server-config';

// Type exports
export type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  RawCategory,
  CategorizeVideosOptions,
  CategorizeVideosWithTierResult,
  LLMInvocation,
} from './service';

// Provider exports (for direct access if needed)
export {
  openaiProvider,
  googleProvider,
  anthropicProvider,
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
