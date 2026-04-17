// OpenAI client for LLM categorization
// Requirements: 5.1, 5.2, 5.3, 5.7
//
// This module re-exports the LLM service for backward compatibility.
// The actual implementation is in src/lib/llm/

export {
  categorizeVideos,
  getProviderById,
  getAllProviders,
  detectProviderForApiKey,
  validateCategorizationResult,
  MAX_CATEGORIES_PER_BATCH,
} from './llm';

export type {
  LLMProvider,
  LLMCategorizationConfig,
  CategorizationResult,
  RawCategory,
  CategorizeVideosOptions,
} from './llm';
