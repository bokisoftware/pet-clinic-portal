import { describe, expect, it } from 'vitest';
import { ConfigError, parseConfig } from './config.js';

const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'sixteen-characters-long' };

describe('parseConfig', () => {
  it('applies defaults', () => {
    const c = parseConfig(base);
    expect(c.port).toBe(3000);
    expect(c.ai.provider).toBe('fake');
    expect(c.jobsEnabled).toBe(true);
    expect(c.vaccinationReminderDays).toBe(10);
    expect(c.appointmentReminderHours).toBe(24);
  });

  it('coerces numbers and booleans from strings', () => {
    const c = parseConfig({ ...base, PORT: '4000', JOBS_ENABLED: 'false', ASSISTANT_DAILY_LIMIT: '5' });
    expect(c.port).toBe(4000);
    expect(c.jobsEnabled).toBe(false);
    expect(c.assistantDailyLimit).toBe(5);
  });

  it('treats empty strings as unset so defaults apply', () => {
    const c = parseConfig({ ...base, AI_API_KEY: '', LOG_LEVEL: '' });
    expect(c.ai.apiKey).toBe('');
    expect(c.logLevel).toBe('info');
  });

  it('marks the refresh cookie secure in production unless COOKIE_SECURE says otherwise', () => {
    expect(parseConfig(base).cookieSecure).toBe(false);
    expect(parseConfig({ ...base, NODE_ENV: 'production' }).cookieSecure).toBe(true);
    expect(parseConfig({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
  });

  it('lists every invalid variable in one readable error', () => {
    expect(() => parseConfig({ JWT_SECRET: 'short', PORT: 'abc' })).toThrow(ConfigError);
    try {
      parseConfig({ JWT_SECRET: 'short', PORT: 'abc' });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      expect(message).toContain('DATABASE_URL');
      expect(message).toContain('JWT_SECRET');
      expect(message).toContain('PORT');
    }
  });

  it('switches every AI setting to OpenRouter and needs its key', () => {
    expect(() => parseConfig({ ...base, AI_PROVIDER: 'openrouter' })).toThrow(/OPENROUTER_API_KEY/);
    const c = parseConfig({ ...base, AI_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'sk-or-test' });
    expect(c.ai).toMatchObject({
      provider: 'openrouter',
      apiKey: 'sk-or-test',
      baseUrl: 'https://openrouter.ai/api/v1',
      embedBaseUrl: 'https://openrouter.ai/api/v1',
      chatModel: 'openai/gpt-oss-120b',
      embedModel: 'openai/text-embedding-3-small',
      embedDimensions: 768,
      embedQueryPrefix: '',
      rerank: false,
      routing: { data_collection: 'deny', zdr: true, sort: 'throughput' },
    });
    expect(parseConfig(base).ai).toMatchObject({
      provider: 'fake',
      rerank: true,
      routing: null,
      embedDimensions: null,
    });
  });
  it('leaves error tracking off without a DSN and names the release after the package version', () => {
    expect(parseConfig(base).errorTracking).toEqual({
      dsn: null,
      environment: 'development',
      release: expect.stringMatching(/^pet-portal-api@\d+\.\d+\.\d+$/),
    });
    expect(
      parseConfig({
        ...base,
        SENTRY_DSN: 'https://key@errors.example.com/1',
        SENTRY_ENVIRONMENT: 'demo',
        SENTRY_RELEASE: 'api@abc123',
      }).errorTracking,
    ).toEqual({ dsn: 'https://key@errors.example.com/1', environment: 'demo', release: 'api@abc123' });
  });
  it('offers the demo accounts by default and the admin one only when asked', () => {
    expect(parseConfig(base).demoAccounts).toEqual({ enabled: true, admin: false });
    expect(parseConfig({ ...base, DEMO_ACCOUNTS: 'false', DEMO_ADMIN_ACCOUNT: 'true' }).demoAccounts).toEqual(
      {
        enabled: false,
        admin: true,
      },
    );
  });
});
