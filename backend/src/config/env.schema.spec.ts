import { describe, expect, it } from 'vitest';

import { validateEnv } from './env.schema.js';

const minimal = { DATABASE_URL: 'postgresql://user:pass@localhost:5432/db' };

describe('validateEnv', () => {
  it('applies defaults and coerces numeric strings', () => {
    const env = validateEnv({ ...minimal, PORT: '4000' });

    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.VIDEO_PROCESSING_CONCURRENCY).toBe(1);
    expect(env.CLOUDINARY_API_SECRET).toBe('');
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects an out-of-range processing concurrency', () => {
    expect(() =>
      validateEnv({ ...minimal, VIDEO_PROCESSING_CONCURRENCY: '0' }),
    ).toThrow(/VIDEO_PROCESSING_CONCURRENCY/);
  });

  it('defaults to the mock generation provider outside production', () => {
    expect(validateEnv(minimal).GENERATION_PROVIDER).toBe('mock');
  });

  it('refuses to guess the generation provider in production', () => {
    expect(() =>
      validateEnv({ ...minimal, NODE_ENV: 'production', FAL_KEY: 'key' }),
    ).toThrow(/GENERATION_PROVIDER/);
  });

  it('allows an explicit mock provider in production for a demo deploy', () => {
    const env = validateEnv({
      ...minimal,
      NODE_ENV: 'production',
      GENERATION_PROVIDER: 'mock',
    });

    expect(env.GENERATION_PROVIDER).toBe('mock');
  });

  it('requires FAL_KEY when the fal provider is selected', () => {
    expect(() =>
      validateEnv({ ...minimal, GENERATION_PROVIDER: 'fal' }),
    ).toThrow(/FAL_KEY/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validateEnv({ ...minimal, NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/,
    );
  });
});
