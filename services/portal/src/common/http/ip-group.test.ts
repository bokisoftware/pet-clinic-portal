import { describe, expect, it } from 'vitest';
import { ipGroup, ipNetwork } from './ip-group.js';

describe('ipNetwork', () => {
  it('keeps IPv4 addresses whole', () => {
    expect(ipNetwork('203.0.113.7')).toBe('203.0.113.7');
    expect(ipNetwork('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('groups IPv6 addresses by their /64', () => {
    expect(ipNetwork('2001:db8:1:2:aaaa::1')).toBe('2001:0db8:0001:0002::/64');
    expect(ipNetwork('2001:db8:1:2::ffff')).toBe(ipNetwork('2001:db8:1:2:aaaa::1'));
    expect(ipNetwork('2001:db8::1')).toBe('2001:0db8:0000:0000::/64');
  });

  it('maps anything else to one bucket', () => {
    expect(ipNetwork('not an ip')).toBe('unknown');
  });
});

describe('ipGroup', () => {
  it('hashes the network with the salt so raw addresses are never stored', () => {
    const group = ipGroup('203.0.113.7', 'salt');
    expect(group).toMatch(/^[0-9a-f]{32}$/);
    expect(group).not.toContain('203');
    expect(ipGroup('203.0.113.7', 'other')).not.toBe(group);
    expect(ipGroup('2001:db8:1:2::1', 'salt')).toBe(ipGroup('2001:db8:1:2::2', 'salt'));
  });
});
