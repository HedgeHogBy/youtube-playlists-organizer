import { validateEnvironment, assertValidEnvironment } from './env.validation';

describe('env.validation (B8)', () => {
  it('returns warnings but valid=true in non-production when variables are missing', () => {
    const res = validateEnvironment({ NODE_ENV: 'development' });
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('returns errors and throws in production when required variables or secret lengths are invalid', () => {
    const badProdEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      JWT_SECRET: 'short',
      TOKEN_ENCRYPTION_SECRET: 'short',
    };

    const res = validateEnvironment(badProdEnv);
    expect(res.valid).toBe(false);
    expect(res.errors).toEqual(
      expect.arrayContaining([
        'Missing required environment variable: DATABASE_URL',
        'Missing required environment variable: GOOGLE_CLIENT_ID',
        'JWT_SECRET must be at least 32 characters in production.',
        'TOKEN_ENCRYPTION_SECRET must be at least 32 characters in production.',
      ]),
    );

    expect(() => assertValidEnvironment(badProdEnv)).toThrow(
      'Invalid environment configuration',
    );
  });

  it('passes in production when all required variables and an LLM key are configured', () => {
    const validProdEnv: NodeJS.ProcessEnv = {
      NODE_ENV: 'production',
      DATABASE_URL: 'mysql://u:p@host:3306/db',
      JWT_SECRET: 'a-very-strong-jwt-secret-at-least-32-chars',
      TOKEN_ENCRYPTION_SECRET: 'a-very-strong-enc-secret-at-least-32-chars',
      GOOGLE_CLIENT_ID: 'client-id',
      GOOGLE_CLIENT_SECRET: 'client-secret',
      FRONTEND_URL: 'https://app.example.com',
      GOOGLE_CALLBACK_URL: 'https://app.example.com/api/auth/google/callback',
      GEMINI_API_KEY: 'AIzaSyTest',
    };

    const res = assertValidEnvironment(validProdEnv);
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });
});
