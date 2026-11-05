import { pino } from 'pino';
import { describe, expect, it, vi } from 'vitest';
import { NoHumanCheck, TurnstileCheck } from './turnstile.js';

const log = pino({ level: 'silent' });

function reply(body: unknown): typeof fetch {
  return vi.fn(async () => new Response(JSON.stringify(body)));
}

describe('TurnstileCheck', () => {
  it('passes when Cloudflare says success', async () => {
    const fetchFn = reply({ success: true });
    expect(await new TurnstileCheck('secret', log, fetchFn).verify('token', '203.0.113.7')).toBe(true);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('fails without a token, on a failed check and when Cloudflare is unreachable', async () => {
    expect(await new TurnstileCheck('secret', log, reply({ success: true })).verify(undefined, 'ip')).toBe(
      false,
    );
    expect(await new TurnstileCheck('secret', log, reply({ success: false })).verify('t', 'ip')).toBe(false);
    const down: typeof fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await new TurnstileCheck('secret', log, down).verify('t', 'ip')).toBe(false);
  });
});

describe('NoHumanCheck', () => {
  it('lets everyone through when no secret is configured', async () => {
    const check = new NoHumanCheck();
    expect(check.required).toBe(false);
    expect(await check.verify()).toBe(true);
  });
});
