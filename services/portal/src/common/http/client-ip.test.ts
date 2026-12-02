import { describe, expect, it } from 'vitest';
import { addressOf } from './client-ip.js';

describe('addressOf', () => {
  const headers = { 'cf-connecting-ip': ' 203.0.113.7 ', 'x-forwarded-for': '198.51.100.1, 203.0.113.7' };

  it('reads the address Cloudflare reports when that header is trusted', () => {
    expect(addressOf(headers, '10.0.0.1', true)).toBe('203.0.113.7');
  });

  it('ignores the header when it is not trusted, so a visitor cannot choose their address', () => {
    expect(addressOf(headers, '10.0.0.1', false)).toBe('10.0.0.1');
  });

  it('falls back to the connection address when the header is missing or empty', () => {
    expect(addressOf({}, '10.0.0.1', true)).toBe('10.0.0.1');
    expect(addressOf({ 'cf-connecting-ip': '' }, '10.0.0.1', true)).toBe('10.0.0.1');
    expect(addressOf({}, undefined, true)).toBeUndefined();
  });
});
