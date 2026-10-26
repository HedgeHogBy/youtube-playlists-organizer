import {
  getProviderCredential,
  getConfiguredProviders,
  getConfiguredCredentialValues,
  isMockMode,
  getMaxVideosPerAnalysis,
} from './server-config';

describe('server-config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.USE_MOCK_DATA;
    delete process.env.NEXT_PUBLIC_USE_MOCK_DATA;
    delete process.env.MAX_VIDEOS_PER_ANALYSIS;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('getProviderCredential', () => {
    it('returns null when environment variable is unset or whitespace', () => {
      expect(getProviderCredential('openai')).toBeNull();
      process.env.OPENAI_API_KEY = '   ';
      expect(getProviderCredential('openai')).toBeNull();
    });

    it('returns trimmed credential for openai and anthropic', () => {
      process.env.OPENAI_API_KEY = '  sk-test-openai-key  ';
      process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key';
      expect(getProviderCredential('openai')).toBe('sk-test-openai-key');
      expect(getProviderCredential('anthropic')).toBe('sk-ant-test-key');
    });

    it('supports both GEMINI_API_KEY and GOOGLE_API_KEY for google provider', () => {
      process.env.GOOGLE_API_KEY = 'google-fallback-key';
      expect(getProviderCredential('google')).toBe('google-fallback-key');

      process.env.GEMINI_API_KEY = 'gemini-primary-key';
      expect(getProviderCredential('google')).toBe('gemini-primary-key');
    });

    it('returns null for unknown provider', () => {
      expect(getProviderCredential('unknown')).toBeNull();
    });
  });

  describe('getConfiguredProviders & getConfiguredCredentialValues', () => {
    it('returns only configured providers and their secret values', () => {
      process.env.OPENAI_API_KEY = 'secret-openai-123';
      process.env.GEMINI_API_KEY = 'secret-gemini-456';

      expect(getConfiguredProviders()).toEqual(['openai', 'google']);
      expect(getConfiguredCredentialValues()).toEqual([
        'secret-openai-123',
        'secret-gemini-456',
      ]);
    });
  });

  describe('isMockMode & getMaxVideosPerAnalysis', () => {
    it('detects mock mode from USE_MOCK_DATA or NEXT_PUBLIC_USE_MOCK_DATA', () => {
      expect(isMockMode()).toBe(false);
      process.env.NEXT_PUBLIC_USE_MOCK_DATA = 'true';
      expect(isMockMode()).toBe(true);
    });

    it('returns default 500 or custom positive integer for MAX_VIDEOS_PER_ANALYSIS', () => {
      expect(getMaxVideosPerAnalysis()).toBe(500);
      process.env.MAX_VIDEOS_PER_ANALYSIS = '250';
      expect(getMaxVideosPerAnalysis()).toBe(250);
    });
  });
});
