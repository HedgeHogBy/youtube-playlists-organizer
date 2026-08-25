// API Key Validation utilities
// Requirements: 4.3, 4.4

/**
 * Supported LLM providers for API key validation
 */
export type LLMProvider = 'openai' | 'google' | 'anthropic';

/**
 * Result of API key format validation
 */
export interface ApiKeyFormatValidation {
  valid: boolean;
  provider: LLMProvider | null;
  error?: string;
}

/**
 * Result of API key connectivity test
 */
export interface ApiKeyConnectivityResult {
  valid: boolean;
  provider: LLMProvider;
  error?: string;
  modelAvailable?: boolean;
}

/**
 * API key format patterns for each provider
 * These patterns validate the structure of API keys without making network requests
 */
const API_KEY_PATTERNS: Record<LLMProvider, RegExp> = {
  // OpenAI keys start with "sk-" followed by alphanumeric characters
  // Modern keys can be "sk-proj-" or "sk-" followed by 48+ chars
  openai: /^sk-(?:proj-)?[a-zA-Z0-9]{32,}$/,

  // Google API keys are typically 39 characters, alphanumeric with underscores
  google: /^AIza[a-zA-Z0-9_-]{35}$/,

  // Anthropic keys start with "sk-ant-" followed by alphanumeric characters
  anthropic: /^sk-ant-[a-zA-Z0-9-]{32,}$/,
};

/**
 * Human-readable descriptions of expected key formats
 */
const API_KEY_FORMAT_DESCRIPTIONS: Record<LLMProvider, string> = {
  openai:
    'OpenAI keys should start with "sk-" or "sk-proj-" followed by alphanumeric characters',
  google: 'Google API keys should start with "AIza" followed by 35 characters',
  anthropic:
    'Anthropic keys should start with "sk-ant-" followed by alphanumeric characters',
};

/**
 * Validates the format of an API key for a specific provider.
 * Does not make network requests - only validates the key structure.
 *
 * Requirements: 4.3 - Validate the key format
 *
 * @param apiKey - The API key to validate
 * @param provider - The LLM provider to validate against
 * @returns Validation result with valid flag and optional error message
 */
export function validateApiKeyFormat(
  apiKey: string,
  provider: LLMProvider,
): ApiKeyFormatValidation {
  if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
    return {
      valid: true,
      provider,
    };
  }

  // Check for empty or whitespace-only keys
  if (!apiKey || apiKey.trim().length === 0) {
    return {
      valid: false,
      provider: null,
      error: 'API key cannot be empty',
    };
  }

  const trimmedKey = apiKey.trim();
  const pattern = API_KEY_PATTERNS[provider];

  if (!pattern) {
    return {
      valid: false,
      provider: null,
      error: `Unknown provider: ${provider}`,
    };
  }

  if (pattern.test(trimmedKey)) {
    return {
      valid: true,
      provider,
    };
  }

  return {
    valid: false,
    provider,
    error: API_KEY_FORMAT_DESCRIPTIONS[provider],
  };
}

/**
 * Detects the provider from an API key based on its format.
 * Returns null if the key doesn't match any known provider format.
 *
 * @param apiKey - The API key to detect provider for
 * @returns The detected provider or null
 */
export function detectProviderFromKey(apiKey: string): LLMProvider | null {
  if (!apiKey || apiKey.trim().length === 0) {
    return null;
  }

  const trimmedKey = apiKey.trim();

  for (const [provider, pattern] of Object.entries(API_KEY_PATTERNS)) {
    if (pattern.test(trimmedKey)) {
      return provider as LLMProvider;
    }
  }

  return null;
}

/**
 * Validates an API key format by auto-detecting the provider.
 * Useful when the user hasn't explicitly selected a provider.
 *
 * @param apiKey - The API key to validate
 * @returns Validation result with detected provider
 */
export function validateApiKeyFormatAutoDetect(
  apiKey: string,
): ApiKeyFormatValidation {
  if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
    return {
      valid: true,
      provider: 'openai',
    };
  }

  if (!apiKey || apiKey.trim().length === 0) {
    return {
      valid: false,
      provider: null,
      error: 'API key cannot be empty',
    };
  }

  const provider = detectProviderFromKey(apiKey);

  if (provider) {
    return {
      valid: true,
      provider,
    };
  }

  return {
    valid: false,
    provider: null,
    error:
      'API key format not recognized. Supported formats: OpenAI (sk-...), Google (AIza...), Anthropic (sk-ant-...)',
  };
}

/**
 * Gets the list of supported providers for API key validation.
 */
export function getSupportedProviders(): LLMProvider[] {
  return Object.keys(API_KEY_PATTERNS) as LLMProvider[];
}

/**
 * Gets the format description for a provider.
 */
export function getApiKeyFormatDescription(provider: LLMProvider): string {
  return API_KEY_FORMAT_DESCRIPTIONS[provider] || 'Unknown provider';
}

// ============================================
// Connectivity Testing
// ============================================

/**
 * API endpoints for connectivity testing
 * These endpoints are used to verify that an API key is valid and has access
 */
const API_TEST_ENDPOINTS: Record<LLMProvider, string> = {
  openai: 'https://api.openai.com/v1/models',
  google: 'https://generativelanguage.googleapis.com/v1/models',
  anthropic: 'https://api.anthropic.com/v1/messages',
};

/**
 * Tests connectivity to an LLM provider using the provided API key.
 * Makes a lightweight API request to verify the key is valid and has access.
 *
 * Requirements: 4.4 - Test connectivity before proceeding
 *
 * @param apiKey - The API key to test
 * @param provider - The LLM provider to test against
 * @returns Connectivity test result
 */
export async function testApiKeyConnectivity(
  apiKey: string,
  provider: LLMProvider,
): Promise<ApiKeyConnectivityResult> {
  if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
    return {
      valid: true,
      provider,
      modelAvailable: true,
    };
  }

  // First validate the format
  const formatValidation = validateApiKeyFormat(apiKey, provider);
  if (!formatValidation.valid) {
    return {
      valid: false,
      provider,
      error: formatValidation.error,
    };
  }

  const trimmedKey = apiKey.trim();
  const endpoint = API_TEST_ENDPOINTS[provider];

  if (!endpoint) {
    return {
      valid: false,
      provider,
      error: `Unknown provider: ${provider}`,
    };
  }

  try {
    const response = await makeProviderTestRequest(
      trimmedKey,
      provider,
      endpoint,
    );
    return response;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error occurred';
    return {
      valid: false,
      provider,
      error: `Connection failed: ${errorMessage}`,
    };
  }
}

/**
 * Makes a test request to the provider's API to verify the key.
 * Each provider has different authentication methods and endpoints.
 */
async function makeProviderTestRequest(
  apiKey: string,
  provider: LLMProvider,
  endpoint: string,
): Promise<ApiKeyConnectivityResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  let url = endpoint;
  let method = 'GET';
  let body: string | undefined;

  switch (provider) {
    case 'openai':
      headers['Authorization'] = `Bearer ${apiKey}`;
      break;

    case 'google':
      // Google uses API key as query parameter
      url = `${endpoint}?key=${apiKey}`;
      break;

    case 'anthropic':
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      // Anthropic requires a POST request with minimal payload to test
      method = 'POST';
      body = JSON.stringify({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'test' }],
      });
      break;

    default:
      return {
        valid: false,
        provider,
        error: `Unsupported provider: ${provider}`,
      };
  }

  const fetchOptions: RequestInit = {
    method,
    headers,
  };

  if (body) {
    fetchOptions.body = body;
  }

  const response = await fetch(url, fetchOptions);

  // Handle different response codes
  if (response.ok) {
    return {
      valid: true,
      provider,
      modelAvailable: true,
    };
  }

  // Handle specific error codes
  const status = response.status;

  if (status === 401 || status === 403) {
    return {
      valid: false,
      provider,
      error: 'Invalid API key or insufficient permissions',
    };
  }

  if (status === 429) {
    // Rate limited but key is valid
    return {
      valid: true,
      provider,
      modelAvailable: true,
      error: 'Rate limited - but API key is valid',
    };
  }

  // For Anthropic, a 400 with specific error might still indicate valid key
  if (provider === 'anthropic' && status === 400) {
    try {
      const errorBody = await response.json();
      // If we get a model-related error, the key is valid
      if (errorBody.error?.type === 'invalid_request_error') {
        return {
          valid: true,
          provider,
          modelAvailable: true,
        };
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  // Try to get error message from response
  let errorMessage = `API returned status ${status}`;
  try {
    const errorBody = await response.json();
    if (errorBody.error?.message) {
      errorMessage = errorBody.error.message;
    } else if (errorBody.message) {
      errorMessage = errorBody.message;
    }
  } catch {
    // Ignore JSON parse errors
  }

  return {
    valid: false,
    provider,
    error: errorMessage,
  };
}

/**
 * Tests connectivity with auto-detected provider.
 * Useful when the user hasn't explicitly selected a provider.
 *
 * @param apiKey - The API key to test
 * @returns Connectivity test result with detected provider
 */
export async function testApiKeyConnectivityAutoDetect(
  apiKey: string,
): Promise<ApiKeyConnectivityResult> {
  const provider = detectProviderFromKey(apiKey);

  if (!provider) {
    return {
      valid: false,
      provider: 'openai', // Default for error reporting
      error: 'Could not detect provider from API key format',
    };
  }

  return testApiKeyConnectivity(apiKey, provider);
}

/**
 * Validates and tests an API key in one operation.
 * First validates format, then tests connectivity if format is valid.
 *
 * Requirements: 4.3, 4.4 - Validate format and test connectivity
 *
 * @param apiKey - The API key to validate and test
 * @param provider - Optional provider (auto-detected if not provided)
 * @returns Combined validation and connectivity result
 */
export async function validateAndTestApiKey(
  apiKey: string,
  provider?: LLMProvider,
): Promise<ApiKeyConnectivityResult> {
  // Auto-detect provider if not provided
  const detectedProvider = provider || detectProviderFromKey(apiKey);

  if (!detectedProvider) {
    return {
      valid: false,
      provider: 'openai', // Default for error reporting
      error:
        'API key format not recognized. Supported formats: OpenAI (sk-...), Google (AIza...), Anthropic (sk-ant-...)',
    };
  }

  // Validate format first
  const formatValidation = validateApiKeyFormat(apiKey, detectedProvider);
  if (!formatValidation.valid) {
    return {
      valid: false,
      provider: detectedProvider,
      error: formatValidation.error,
    };
  }

  // Test connectivity
  return testApiKeyConnectivity(apiKey, detectedProvider);
}
