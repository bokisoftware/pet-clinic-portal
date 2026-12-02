import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedPet } from '../../helpers/seed.js';

type Settings = { scope: string; canChange: boolean; features: { key: string; on: boolean }[] };

describe('AI settings API and the gate on AI routes', () => {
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

  const url = '/api/v1/ai/settings';
  const save = (who: string, off: string[]) =>
    app.inject({ method: 'PUT', url, headers: authHeader(app, who), payload: { off } });
  const read = async (who: string) =>
    (await app.inject({ method: 'GET', url, headers: authHeader(app, who) })).json<Settings>();
  const refine = (who: string, pet = 'max') =>
    app.inject({
      method: 'POST',
      url: `/api/v1/pets/${seedPet(pet).id}/notes/refine`,
      headers: authHeader(app, who),
      payload: { notes: 'vomiting 2d, off food', format: 'prose' },
    });

  it('everything is on by default, per clinic for vets and per account for pet owners; 401 without a token', async () => {
    const vet = await read('benCarter');
    expect(vet).toMatchObject({ scope: 'clinic', canChange: false });
    expect(vet.features.map((feature) => feature.key)).toContain('visit_notes');
    expect(vet.features.every((feature) => feature.on)).toBe(true);
    const manager = await read('annJames');
    expect(manager.canChange).toBe(true);
    const owner = await read('miaWalker');
    expect(owner).toMatchObject({ scope: 'personal', canChange: true });
    expect(owner.features.map((feature) => feature.key)).toEqual([
      'assistant',
      'record_explanations',
      'visit_prep',
      'quick_replies',
    ]);
    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
  });

  it('a manager switches a feature off for every vet of the clinic and the api then refuses it', async () => {
    expect((await refine('benCarter')).statusCode).toBe(200);
    expect((await save('benCarter', ['visit_notes'])).statusCode).toBe(403);
    const saved = await save('annJames', ['visit_notes', 'assistant']);
    expect(saved.statusCode).toBe(200);
    const off = saved.json<Settings>().features.filter((feature) => !feature.on);
    expect(off.map((feature) => feature.key)).toEqual(['visit_notes']);
    expect((await read('benCarter')).features.find((feature) => feature.key === 'visit_notes')?.on).toBe(
      false,
    );
    const refused = await refine('benCarter');
    expect(refused.statusCode).toBe(403);
    expect(refused.json<{ detail: string }>().detail).toBe('This AI feature is turned off in the settings.');
    expect((await refine('williamClark', 'rocky')).statusCode).toBe(200);
    expect((await save('annJames', [])).statusCode).toBe(200);
    expect((await refine('benCarter')).statusCode).toBe(200);
  });

  it('a pet owner switches the assistant off for their own account only', async () => {
    const ask = (who: string, pet: string) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/pets/${seedPet(pet).id}/assistant`,
        headers: authHeader(app, who),
        payload: { question: 'How much should he eat?' },
      });
    expect((await ask('miaWalker', 'max')).statusCode).toBe(200);
    expect((await save('miaWalker', ['assistant'])).statusCode).toBe(200);
    expect((await ask('miaWalker', 'max')).statusCode).toBe(403);
    expect((await ask('samRiversNorth', 'luna')).statusCode).toBe(200);
    expect((await save('miaWalker', ['nonsense'])).statusCode).toBe(400);
  });
});
