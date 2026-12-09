import { describe, it, expect } from 'vitest';
import { validateEnv } from './env.validation.js';

describe('validateEnv', () => {
  it('applies defaults for development when optional values are omitted', () => {
    const env = validateEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
  });

  it('rejects invalid PORT values', () => {
    expect(() => validateEnv({ PORT: '99999' })).toThrow(/Invalid PORT/);
    expect(() => validateEnv({ PORT: 'abc' })).toThrow(/Invalid PORT/);
  });

  it('requires DATABASE_URL and Supabase credentials in production', () => {
    expect(() => validateEnv({ NODE_ENV: 'production' })).toThrow(
      /DATABASE_URL is required/,
    );
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://localhost:5432/db',
      }),
    ).toThrow(/SUPABASE_URL/);
  });

  it('parses comma-separated CORS_ORIGINS', () => {
    const env = validateEnv({
      CORS_ORIGINS: 'https://app.umunthuhub.com, https://admin.umunthuhub.com',
    });
    expect(env.CORS_ORIGINS).toEqual([
      'https://app.umunthuhub.com',
      'https://admin.umunthuhub.com',
    ]);
  });
});

