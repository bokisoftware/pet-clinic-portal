import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { logRequests, pathOf, requestIdOf } from './request-log.js';

function requestWith(id: string | undefined) {
  return { headers: id === undefined ? {} : { 'x-request-id': id } } as Parameters<typeof requestIdOf>[0];
}

describe('request log', () => {
  it('keeps the gateway request id and replaces a missing or odd one', () => {
    expect(requestIdOf(requestWith('27c788e1c017955440c68c6e27467628'))).toBe(
      '27c788e1c017955440c68c6e27467628',
    );
    expect(requestIdOf(requestWith(undefined))).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestIdOf(requestWith('x y'))).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('drops the query string from the logged path', () => {
    expect(pathOf('/api/v1/pets?limit=5')).toBe('/api/v1/pets');
    expect(pathOf('/api/v1/pets')).toBe('/api/v1/pets');
  });

  it('writes one line per request with the route pattern, and none for the health probe', async () => {
    const lines: string[] = [];
    const app = Fastify({
      logger: { level: 'info', stream: { write: (line: string) => lines.push(line) } },
      disableRequestLogging: true,
      genReqId: requestIdOf,
    });
    logRequests(app);
    app.get('/health', async () => ({ ok: true }));
    app.get('/pets/:id', async () => ({ ok: true }));
    await app.inject({ url: '/health' });
    await app.inject({ url: '/pets/7?x=1', headers: { 'x-request-id': 'abcdef0123456789' } });
    await app.close();
    const entries = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      msg: 'request',
      method: 'GET',
      path: '/pets/:id',
      status: 200,
      reqId: 'abcdef0123456789',
    });
  });
});
