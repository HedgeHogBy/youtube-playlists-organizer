// Server-side LLM credential configuration
// Managed LLM tiers: credentials are read exclusively from the NestJS process
// environment and are never accepted from, stored for, or returned to clients.

/** Maps provider IDs to the environment variable that holds their credential */
export const PROVIDER_ENV_VARS: Readonly<Record<string, string>> = {
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  google: 'GEMINI_API_KEY',
};

/**
 * Returns the configured credential for a provider, or null when the variable
 * is missing or blank. Never log or serialize the returned value.
 */
export function getProviderCredential(providerId: string): string | null {
  if (providerId === 'google') {
    const val = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!val || val.trim().length === 0) return null;
    return val.trim();
  }
  const envVar = PROVIDER_ENV_VARS[providerId];
  if (!envVar) return null;
  const value = process.env[envVar];
  if (!value || value.trim().length === 0) return null;
  return value.trim();
}

/** Returns the IDs of providers with a configured credential */
export function getConfiguredProviders(): string[] {
  return Object.keys(PROVIDER_ENV_VARS).filter(
    (id) => getProviderCredential(id) !== null,
  );
}

/** Returns every configured credential value (used to scrub responses/logs) */
export function getConfiguredCredentialValues(): string[] {
  return getConfiguredProviders()
    .map((id) => getProviderCredential(id))
    .filter((v): v is string => !!v);
}

/** Whether the backend runs in mock mode (no real LLM calls) */
export function isMockMode(): boolean {
  return (
    process.env.USE_MOCK_DATA === 'true' ||
    process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true'
  );
}

/** Maximum videos accepted in a single analysis request */
export function getMaxVideosPerAnalysis(): number {
  const raw = Number(process.env.MAX_VIDEOS_PER_ANALYSIS);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 500;
}

/** Server-enforced cost threshold in USD above which explicit confirmation is required */
export function getCostThresholdUsd(defaultThreshold = 0.1): number {
  const raw = Number(process.env.COST_THRESHOLD_USD);
  return Number.isFinite(raw) && raw > 0 ? raw : defaultThreshold;
}
