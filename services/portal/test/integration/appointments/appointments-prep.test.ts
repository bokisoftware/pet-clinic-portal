import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll } from '../../helpers/seed.js';

describe('appointments prep API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  const url = (key: string) => `/api/v1/appointments/${manifest().appointments[key]!}/prep`;

  it('200 three to five lines for the owner of the pet, the same lines for a vet of the clinic', async () => {
    const owner = await app.inject({
      method: 'GET',
      url: url('maxFollowUpRequested'),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(owner.statusCode).toBe(200);
    const lines: string[] = owner.json().lines;
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(lines.every((line) => line.trim().length > 0)).toBe(true);
    const vet = await app.inject({
      method: 'GET',
      url: url('maxFollowUpRequested'),
      headers: authHeader(app, 'benCarter'),
    });
    expect(vet.statusCode).toBe(200);
    expect(vet.json().lines).toEqual(lines);
  });

  it("404 another owner's appointment; 404 another clinic; 403 admin; 401 anonymous", async () => {
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url('maxFollowUpRequested'),
          headers: authHeader(app, 'samRiversNorth'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url('maxFollowUpRequested'),
          headers: authHeader(app, 'noahReed'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url('maxFollowUpRequested'),
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(403);
    expect((await app.inject({ method: 'GET', url: url('maxFollowUpRequested') })).statusCode).toBe(401);
  });
});
