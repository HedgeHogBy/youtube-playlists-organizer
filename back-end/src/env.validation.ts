export interface EnvValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const REQUIRED_PROD_ENV_VARS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'TOKEN_ENCRYPTION_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'FRONTEND_URL',
  'GOOGLE_CALLBACK_URL',
] as const;

const LLM_PROVIDER_KEYS = [
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
] as const;

export function validateEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProd = env.NODE_ENV === 'production';

  for (const key of REQUIRED_PROD_ENV_VARS) {
    const val = env[key]?.trim();
    if (!val) {
      if (isProd) {
        errors.push(`Missing required environment variable: ${key}`);
      } else {
        warnings.push(
          `Environment variable ${key} is not set (using dev fallback)`,
        );
      }
    }
  }

  if (
    isProd &&
    env.JWT_SECRET &&
    (env.JWT_SECRET.length < 32 ||
      env.JWT_SECRET === 'super-secret-default-key-change-me')
  ) {
    errors.push('JWT_SECRET must be at least 32 characters in production.');
  }

  if (
    isProd &&
    env.TOKEN_ENCRYPTION_SECRET &&
    env.TOKEN_ENCRYPTION_SECRET.length < 32
  ) {
    errors.push(
      'TOKEN_ENCRYPTION_SECRET must be at least 32 characters in production.',
    );
  }

  const hasAnyLlmKey = LLM_PROVIDER_KEYS.some(
    (k) => (env[k]?.trim().length ?? 0) > 0,
  );
  const isMock =
    env.USE_MOCK_DATA === 'true' || env.NEXT_PUBLIC_USE_MOCK_DATA === 'true';

  if (!hasAnyLlmKey && !isMock) {
    warnings.push(
      'No LLM provider API keys configured (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY). AI categorization tiers will be unavailable.',
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function assertValidEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): EnvValidationResult {
  const result = validateEnvironment(env);
  if (!result.valid) {
    throw new Error(
      `Invalid environment configuration:\n- ${result.errors.join('\n- ')}`,
    );
  }
  return result;
}
