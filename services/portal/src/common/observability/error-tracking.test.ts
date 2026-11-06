import { describe, expect, it } from 'vitest';
import { createErrorTracker, noErrorTracker, scrubEvent } from './error-tracking.js';

describe('error tracking', () => {
  it('stays off without a DSN', () => {
    expect(createErrorTracker({ dsn: null, environment: 'test', release: 'api@1' })).toBe(noErrorTracker);
  });

  it('keeps only the method, the path and the user id of an event', () => {
    const event = scrubEvent({
      message: 'boom',
      request: {
        method: 'POST',
        url: 'https://api.example.com/api/v1/auth/login?email=a@b.c',
        data: '{"password":"secret"}',
        cookies: { pp_refresh: 'token' },
        headers: { authorization: 'Bearer x' },
        query_string: 'email=a@b.c',
        env: { REMOTE_ADDR: '203.0.113.9' },
      },
      user: { id: 'u1', ip_address: '203.0.113.9', email: 'a@b.c' },
      breadcrumbs: [{ message: 'body' }],
      extra: { body: 'secret' },
    });
    expect(event).toEqual({
      message: 'boom',
      request: { method: 'POST', url: 'https://api.example.com/api/v1/auth/login' },
      user: { id: 'u1' },
    });
    expect(scrubEvent({ user: { ip_address: '203.0.113.9' } })).toEqual({ user: {} });
  });
});
