// Categorization tier catalog and resolver (Strategy selection)
// Managed LLM tiers: a requested tier resolves to the first candidate whose
// provider credential is configured on the server.

import { getLLMConfig, getModelConfig, type LLMTierConfig } from '../tokens';
import type { LLMProvider } from './types';
import { openaiProvider, googleProvider, anthropicProvider } from './providers';
import { getProviderCredential, isMockMode } from './server-config';

export const TIER_IDS = ['fast', 'quality'] as const;
export type TierId = (typeof TIER_IDS)[number];

export function isTierId(value: unknown): value is TierId {
  return (
    typeof value === 'string' && (TIER_IDS as readonly string[]).includes(value)
  );
}

const providerRegistry: Record<string, LLMProvider> = {
  openai: openaiProvider,
  google: googleProvider,
  anthropic: anthropicProvider,
};

export function getProviderStrategy(providerId: string): LLMProvider | null {
  return providerRegistry[providerId] ?? null;
}

export interface ResolvedTier {
  tier: TierId;
  /** Strategy instance */
  provider: LLMProvider;
  providerId: string;
  /** Catalog key, used for pricing */
  model: string;
  /** Human-readable model name */
  modelName: string;
  /** Identifier sent to the vendor */
  apiModelId: string;
  /** Server credential: NEVER serialize */
  credential: string;
}

export interface TierAvailability {
  tier: TierId;
  label: string;
  description: string;
  available: boolean;
  provider?: string;
  model?: string;
  modelName?: string;
}

export function getTierCatalog(): Record<TierId, LLMTierConfig> {
  const tiers = getLLMConfig().tiers;
  const catalog = {} as Record<TierId, LLMTierConfig>;
  for (const id of TIER_IDS) {
    if (tiers[id]) catalog[id] = tiers[id];
  }
  return catalog;
}

export function getDefaultTier(): TierId {
  const configured = getLLMConfig().defaults.tier;
  return isTierId(configured) ? configured : 'fast';
}

/**
 * Validates that every tier exists and every candidate references a priced
 * model with a vendor API identifier and a known provider strategy.
 */
export function validateTierCatalog(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const tiers = getLLMConfig().tiers;
  for (const id of TIER_IDS) {
    const tier = tiers[id];
    if (!tier) {
      errors.push(`Missing tier: ${id}`);
      continue;
    }
    if (!tier.candidates?.length) {
      errors.push(`Tier ${id} has no candidates`);
    }
    for (const c of tier.candidates ?? []) {
      const m = getModelConfig(c.provider, c.model);
      if (!m) {
        errors.push(`Tier ${id}: unknown model ${c.provider}/${c.model}`);
        continue;
      }
      if (
        typeof m.inputCostPer1M !== 'number' ||
        typeof m.outputCostPer1M !== 'number'
      ) {
        errors.push(`Tier ${id}: model ${c.provider}/${c.model} lacks pricing`);
      }
      if (!m.apiModelId) {
        errors.push(
          `Tier ${id}: model ${c.provider}/${c.model} lacks apiModelId`,
        );
      }
      if (!getProviderStrategy(c.provider)) {
        errors.push(`Tier ${id}: no strategy for provider ${c.provider}`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Resolves a tier to the first candidate whose credential is configured */
export function resolveTier(tier: TierId): ResolvedTier | null {
  const tierConfig = getLLMConfig().tiers[tier];
  if (!tierConfig) return null;

  for (const candidate of tierConfig.candidates) {
    const credential = getProviderCredential(candidate.provider);
    if (!credential) continue;
    const provider = getProviderStrategy(candidate.provider);
    const modelConfig = getModelConfig(candidate.provider, candidate.model);
    if (!provider || !modelConfig) continue;
    return {
      tier,
      provider,
      providerId: candidate.provider,
      model: candidate.model,
      modelName: modelConfig.name,
      apiModelId: modelConfig.apiModelId,
      credential,
    };
  }
  return null;
}

/** Reports tier availability for the UI (no credentials) */
export function getTierAvailability(): TierAvailability[] {
  const catalog = getTierCatalog();
  const mock = isMockMode();
  return TIER_IDS.filter((id) => catalog[id]).map((id) => {
    const base = {
      tier: id,
      label: catalog[id].label,
      description: catalog[id].description,
    };
    if (mock) {
      return {
        ...base,
        available: true,
        provider: 'mock',
        model: `mock-${id}`,
        modelName: `Mock ${catalog[id].label}`,
      };
    }
    const resolved = resolveTier(id);
    if (!resolved) return { ...base, available: false };
    return {
      ...base,
      available: true,
      provider: resolved.providerId,
      model: resolved.model,
      modelName: resolved.modelName,
    };
  });
}
