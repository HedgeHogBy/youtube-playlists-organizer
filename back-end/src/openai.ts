// OpenAI client for LLM categorization
// Requirements: 5.1, 5.2, 5.3, 5.7
//
// This module re-exports the LLM service for backward compatibility.
// The actual implementation is in src/llm/

export {
  categorizeVideos,
  getProviderById,
  getAllProviders,
  validateCategorizationResult,
  MAX_CATEGORIES_PER_BATCH,
  TierUnavailableError,
  LLMProviderError,
  resolveTier,
  getTierAvailability,
  isTierId,
  getTierCatalog,
  getDefaultTier,
  validateTierCatalog,
} from './llm';

export type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  RawCategory,
  CategorizeVideosOptions,
  CategorizeVideosWithTierResult,
  LLMInvocation,
  TierId,
  ResolvedTier,
  TierAvailability,
} from './llm';
