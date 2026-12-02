import { describe, expect, it } from 'vitest';
import { buildLoggerOptions, requestSerializer } from './logger.js';

const NETWORK = { ipSalt: 'salt', trustCloudflare: false };

describe('request logging', () => {
  it('logs the method, the url and a hashed network, never the address', () => {
    const logged = requestSerializer(NETWORK)({ method: 'GET', url: '/api/v1/me', ip: '203.0.113.7' });
    expect(logged).toEqual({
      method: 'GET',
      url: '/api/v1/me',
      network: expect.stringMatching(/^[0-9a-f]{12}$/),
    });
    expect(JSON.stringify(logged)).not.toContain('203.0.113');
    expect(requestSerializer(NETWORK)({ method: 'GET', url: '/' }).network).toBeNull();
  });

  it('groups by the address Cloudflare reports only when that header is trusted', () => {
    const request = {
      method: 'GET',
      url: '/',
      ip: '10.0.0.1',
      headers: { 'cf-connecting-ip': '203.0.113.7' },
    };
    const direct = requestSerializer(NETWORK)({ method: 'GET', url: '/', ip: '203.0.113.7' }).network;
    expect(requestSerializer({ ...NETWORK, trustCloudflare: true })(request).network).toBe(direct);
    expect(requestSerializer(NETWORK)(request).network).not.toBe(direct);
  });

  it('installs the serializer only when a salt is given', () => {
    expect(buildLoggerOptions({ env: 'production', logLevel: 'info' }, NETWORK).serializers).toBeDefined();
    expect(buildLoggerOptions({ env: 'production', logLevel: 'info' }).serializers).toBeUndefined();
  });
});
