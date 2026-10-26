import { getTierCatalog, validateTierCatalog } from './tiers';
import * as TokensModule from '../tokens';

const goodModel = {
  name: 'Good Model',
  inputCostPer1M: 1,
  outputCostPer1M: 2,
  maxContextTokens: 100000,
  apiModelId: 'api-id',
};

describe('tier catalog validation failure branches', () => {
  let getLLMConfigSpy: jest.SpyInstance;
  let getModelConfigSpy: jest.SpyInstance;
  let models: Map<string, unknown>;
  let tiersConfig: Record<string, unknown>;

  beforeEach(() => {
    models = new Map([['google:good', goodModel]]);
    tiersConfig = {
      fast: {
        label: 'F',
        description: 'd',
        candidates: [{ provider: 'google', model: 'good' }],
      },
      quality: {
        label: 'Q',
        description: 'd',
        candidates: [{ provider: 'google', model: 'good' }],
      },
    };

    getLLMConfigSpy = jest
      .spyOn(TokensModule, 'getLLMConfig')
      .mockImplementation(
        () =>
          ({
            providers: {},
            defaults: {
              provider: 'google',
              model: 'good',
              tier: 'fast',
              estimatedOutputTokensPerVideo: 100,
              charsPerToken: 4,
            },
            tiers: tiersConfig,
          }) as unknown as ReturnType<typeof TokensModule.getLLMConfig>,
      );

    getModelConfigSpy = jest
      .spyOn(TokensModule, 'getModelConfig')
      .mockImplementation(
        (provider: string, model: string) =>
          (models.get(`${provider}:${model}`) as ReturnType<
            typeof TokensModule.getModelConfig
          >) ?? null,
      );
  });

  afterEach(() => {
    getLLMConfigSpy.mockRestore();
    getModelConfigSpy.mockRestore();
  });

  it('is valid when every candidate resolves to a priced model and known provider strategy', () => {
    expect(validateTierCatalog()).toEqual({ valid: true, errors: [] });
  });

  it('rejects a catalog with empty tiers object', () => {
    tiersConfig = {};

    expect(getTierCatalog()).toEqual({});
    expect(validateTierCatalog()).toEqual({
      valid: false,
      errors: ['Missing tier: fast', 'Missing tier: quality'],
    });
  });

  it.each(['fast', 'quality'])(
    'rejects a catalog missing the %s tier',
    (missing) => {
      const full = {
        fast: {
          label: 'F',
          description: 'd',
          candidates: [{ provider: 'google', model: 'good' }],
        },
        quality: {
          label: 'Q',
          description: 'd',
          candidates: [{ provider: 'google', model: 'good' }],
        },
      } as Record<string, unknown>;
      delete full[missing];
      tiersConfig = full;

      const validation = validateTierCatalog();
      expect(validation.valid).toBe(false);
      expect(validation.errors).toEqual([`Missing tier: ${missing}`]);
    },
  );

  it('requires at least one candidate per tier, reporting each tier separately', () => {
    tiersConfig = {
      fast: { label: 'F', description: 'd', candidates: [] },
      quality: { label: 'Q', description: 'd' },
    };

    const result = validateTierCatalog();

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      'Tier fast has no candidates',
      'Tier quality has no candidates',
    ]);
  });

  it('reports candidates missing from the model catalog', () => {
    tiersConfig = {
      fast: {
        label: 'F',
        description: 'd',
        candidates: [
          { provider: 'google', model: 'good' },
          { provider: 'google', model: 'ghost' },
        ],
      },
      quality: {
        label: 'Q',
        description: 'd',
        candidates: [{ provider: 'google', model: 'good' }],
      },
    };

    expect(validateTierCatalog()).toEqual({
      valid: false,
      errors: ['Tier fast: unknown model google/ghost'],
    });
  });

  it('reports missing input or output pricing independently of apiModelId', () => {
    models.set('google:no-input', { outputCostPer1M: 2, apiModelId: 'x' });
    models.set('google:no-output', { inputCostPer1M: 1, apiModelId: 'x' });
    tiersConfig = {
      fast: {
        label: 'F',
        description: 'd',
        candidates: [
          { provider: 'google', model: 'no-input' },
          { provider: 'google', model: 'no-output' },
        ],
      },
      quality: {
        label: 'Q',
        description: 'd',
        candidates: [{ provider: 'google', model: 'good' }],
      },
    };

    expect(validateTierCatalog().errors).toEqual([
      'Tier fast: model google/no-input lacks pricing',
      'Tier fast: model google/no-output lacks pricing',
    ]);
  });

  it('reports a missing apiModelId and unknown provider strategy', () => {
    models.set('google:no-api', { inputCostPer1M: 1, outputCostPer1M: 2 });
    models.set('unknown_vendor:good', goodModel);
    tiersConfig = {
      fast: {
        label: 'F',
        description: 'd',
        candidates: [{ provider: 'unknown_vendor', model: 'good' }],
      },
      quality: {
        label: 'Q',
        description: 'd',
        candidates: [{ provider: 'google', model: 'no-api' }],
      },
    };

    expect(validateTierCatalog().errors).toEqual([
      'Tier fast: no strategy for provider unknown_vendor',
      'Tier quality: model google/no-api lacks apiModelId',
    ]);
  });

  it('treats zero pricing as valid (only non-numbers are rejected)', () => {
    models.set('google:free', {
      inputCostPer1M: 0,
      outputCostPer1M: 0,
      apiModelId: 'free',
    });
    tiersConfig = {
      fast: {
        label: 'F',
        description: 'd',
        candidates: [{ provider: 'google', model: 'free' }],
      },
      quality: {
        label: 'Q',
        description: 'd',
        candidates: [{ provider: 'google', model: 'good' }],
      },
    };

    expect(validateTierCatalog()).toEqual({ valid: true, errors: [] });
  });
});
