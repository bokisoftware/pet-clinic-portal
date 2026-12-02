import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll } from '../../helpers/seed.js';

type Medication = {
  name: string;
  activeSubstances: string[];
  targetSpecies: string[];
  spcUrl: string | null;
};

describe('medication search', () => {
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

  const search = (user: string, query: string) =>
    app.inject({ method: 'GET', url: `/api/v1/medications?${query}`, headers: authHeader(app, user) });

  it('finds products by name or active substance, with the pet species first, for vets and owners', async () => {
    const byName = await search('annJames', 'q=metacam&species=dog');
    expect(byName.statusCode).toBe(200);
    const names = byName.json<Medication[]>();
    expect(names.length).toBeGreaterThan(0);
    expect(names[0]?.name.toLowerCase()).toContain('metacam');
    expect(names[0]?.targetSpecies.join(' ')).toMatch(/dog/i);

    const ownerSearch = await search('miaWalker', 'q=meloxicam');
    const bySubstance = ownerSearch.json<Medication[]>();
    expect(
      bySubstance.every(
        (m) => m.activeSubstances.some((s) => /meloxicam/i.test(s)) || /meloxicam/i.test(m.name),
      ),
    ).toBe(true);
    expect(bySubstance.length).toBeLessThanOrEqual(15);

    const typo = (await search('annJames', 'q=amoxicilin')).json<Medication[]>();
    expect(typo.some((m) => m.activeSubstances.some((s) => /amoxicillin/i.test(s)))).toBe(true);
    expect((await search('annJames', 'q=x')).json()).toEqual([]);
    expect((await search('admin', 'q=meloxicam')).statusCode).toBe(403);
  });
});
