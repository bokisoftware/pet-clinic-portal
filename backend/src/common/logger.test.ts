import { describe, expect, it } from 'vitest';
import { buildLoggerOptions, requestSerializer } from './logger.js';

describe('request logging', () => {
  it('logs the method, the url and a hashed network, never the address', () => {
    const logged = requestSerializer('salt')({ method: 'GET', url: '/api/v1/me', ip: '203.0.113.7' });
    expect(logged).toEqual({
      method: 'GET',
      url: '/api/v1/me',
      network: expect.stringMatching(/^[0-9a-f]{12}$/),
    });
    expect(JSON.stringify(logged)).not.toContain('203.0.113');
    expect(requestSerializer('salt')({ method: 'GET', url: '/' }).network).toBeNull();
  });

  it('installs the serializer only when a salt is given', () => {
    expect(buildLoggerOptions({ env: 'production', logLevel: 'info' }, 'salt').serializers).toBeDefined();
    expect(buildLoggerOptions({ env: 'production', logLevel: 'info' }).serializers).toBeUndefined();
  });
});
