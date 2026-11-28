import { describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@sentry/react', () => sentry);

import { initErrorTracking, reportError, scrubEvent, tunnelFor } from './errorTracking';

describe('error tracking', () => {
  it('stays off without a DSN and reports nothing', async () => {
    expect(await initErrorTracking({ dsn: '', environment: 'test', release: 'web@1' })).toBe(false);
    reportError(new Error('ignored'));
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('starts the SDK without personal data and sends router errors to it', async () => {
    const pending = initErrorTracking({
      dsn: 'https://key@errors.example.com/1',
      environment: 'demo',
      release: 'web@1',
    });
    const early = new Error('early');
    reportError(early);
    expect(await pending).toBe(true);
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://key@errors.example.com/1',
        environment: 'demo',
        sendDefaultPii: false,
      }),
    );
    const late = new Error('late');
    reportError(late);
    expect(sentry.captureException.mock.calls.map(([error]) => error)).toEqual([early, late]);
  });

  it('keeps only the path and the user id of an event', () => {
    expect(
      scrubEvent({
        type: undefined,
        request: {
          url: 'https://demo.example.com/portal/x?token=abc',
          headers: { 'User-Agent': 'x' },
          cookies: { a: 'b' },
        },
        user: { id: 'u1', ip_address: '203.0.113.9', email: 'a@b.c' },
        breadcrumbs: [{ message: 'click' }],
      }),
    ).toEqual({ type: undefined, request: { url: 'https://demo.example.com/portal/x' }, user: { id: 'u1' } });
  });

  it('sends through the gateway when the address is the bundled error tracker, and directly otherwise', () => {
    expect(tunnelFor('http://abc123@localhost:7450/2')).toBe('/errors/api/2/envelope/?sentry_key=abc123');
    expect(tunnelFor('https://abc123@o1.ingest.sentry.io/77')).toBeNull();
    expect(tunnelFor('not a dsn')).toBeNull();
  });
});
