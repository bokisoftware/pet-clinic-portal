import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../fakes/recording-provider.js';
import { runSeed } from '../../../src/db/seed/index.js';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedOwner, seedPet, seedUser } from '../../helpers/seed.js';

type Recipient = { userId: string; ownerId: string; email: string; displayName: string };
type Audience = { clinicName: string; recipients: Recipient[] };

const UNKNOWN = '00000000-0000-4000-8000-0000000000ff';

describe('campaign audience, contacts and AI drafts', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const service = () => ({
    authorization: `Bearer ${app.deps.tokens.signService('00000000-0000-4000-8000-00000000a003')}`,
  });
  const north = () => seedClinic('northPaws').id;

  async function audience(filter: Record<string, unknown>, clinicId = north()): Promise<Audience> {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/campaign-audience',
      headers: service(),
      payload: { clinicId, filter },
    });
    expect(res.statusCode, res.body).toBe(200);
    return res.json<Audience>();
  }
  const names = (result: Audience) => result.recipients.map((r) => r.displayName);

  it('an empty filter selects every active owner of the clinic, sorted by name, with the clinic name', async () => {
    const result = await audience({});
    expect(result.clinicName).toBe(seedClinic('northPaws').name);
    expect(result.recipients).toEqual([
      {
        userId: seedUser('miaWalker').id,
        ownerId: seedOwner('miaWalker').id,
        email: seedUser('miaWalker').email,
        displayName: 'Mia Walker',
      },
      {
        userId: seedUser('samRiversNorth').id,
        ownerId: seedOwner('samRiversNorth').id,
        email: seedUser('samRiversNorth').email,
        displayName: 'Sam Rivers',
      },
    ]);
    await app.deps.db
      .update(schema.users)
      .set({ isActive: false })
      .where(eq(schema.users.id, seedUser('miaWalker').id));
    expect(names(await audience({}))).toEqual(['Sam Rivers']);
  });

  it('filters by species of a pet that is not archived', async () => {
    const [max] = await app.deps.db
      .select()
      .from(schema.pets)
      .where(eq(schema.pets.id, seedPet('max').id));
    const [luna] = await app.deps.db
      .select()
      .from(schema.pets)
      .where(eq(schema.pets.id, seedPet('luna').id));
    if (!max || !luna) throw new Error('seeded pets are missing');
    expect(names(await audience({ species: [max.species] }))).toContain('Mia Walker');
    expect(names(await audience({ species: [luna.species] }))).toContain('Sam Rivers');
    expect(names(await audience({ species: ['reptile'] }))).toEqual([]);
    await app.deps.db
      .update(schema.pets)
      .set({ archivedAt: new Date() })
      .where(eq(schema.pets.id, seedPet('max').id));
    expect(names(await audience({ species: [max.species] }))).not.toContain('Mia Walker');
  });

  it('splits owners by a vaccination that is due within 30 days or overdue', async () => {
    expect(names(await audience({ vaccinationDue: true }))).toEqual(['Mia Walker', 'Sam Rivers']);
    await app.deps.db.execute(
      sql`update records set data = jsonb_set(data, '{nextDueAt}', '"2099-01-01"')
          where pet_id = ${seedPet('luna').id} and kind = 'vaccination'`,
    );
    expect(names(await audience({ vaccinationDue: true }))).toEqual(['Mia Walker']);
    expect(names(await audience({ vaccinationDue: false }))).toEqual(['Sam Rivers']);
    await app.deps.db.insert(schema.records).values({
      clinicId: north(),
      petId: seedPet('max').id,
      authorUserId: seedUser('annJames').id,
      kind: 'vaccination',
      occurredAt: new Date(),
      data: { vaccine: 'rabies', nextDueAt: '2099-01-01' },
    });
    await app.deps.db.execute(
      sql`update records set data = jsonb_set(data, '{nextDueAt}', '"2099-01-01"')
          where pet_id = ${seedPet('max').id} and kind = 'vaccination' and data->>'vaccine' <> 'rabies'`,
    );
    expect(names(await audience({ vaccinationDue: true }))).toEqual([]);
  });

  it('selects owners without a completed visit in the last months and by upcoming appointments', async () => {
    expect(names(await audience({ noVisitForMonths: 1 }))).toEqual(['Sam Rivers']);
    const upcoming = names(await audience({ upcomingAppointment: true }));
    const none = names(await audience({ upcomingAppointment: false }));
    expect([...upcoming, ...none].sort()).toEqual(['Mia Walker', 'Sam Rivers']);
    await app.deps.db.execute(
      sql`update appointments set status = 'cancelled' where clinic_id = ${north()} and status in ('requested', 'confirmed')`,
    );
    expect(names(await audience({ upcomingAppointment: true }))).toEqual([]);
    expect(names(await audience({ upcomingAppointment: false, noVisitForMonths: 1 }))).toEqual([
      'Sam Rivers',
    ]);
  });

  it('accepts only service tokens, known clinics and known filter fields', async () => {
    const url = '/api/v1/internal/campaign-audience';
    const payload = { clinicId: north(), filter: {} };
    expect((await app.inject({ method: 'POST', url, payload })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'POST', url, payload, headers: authHeader(app, 'admin') })).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url,
          payload: { clinicId: UNKNOWN, filter: {} },
          headers: service(),
        })
      ).statusCode,
    ).toBe(404);
    for (const filter of [{ colour: 'red' }, { noVisitForMonths: 0 }, { species: ['dragon'] }])
      expect(
        (
          await app.inject({
            method: 'POST',
            url,
            payload: { clinicId: north(), filter },
            headers: service(),
          })
        ).statusCode,
      ).toBe(400);
  });

  it('returns a user contact with clinic and manager flag to services only', async () => {
    const url = (id: string) => `/api/v1/internal/users/${id}/contact`;
    const owner = await app.inject({ method: 'GET', url: url(seedUser('miaWalker').id), headers: service() });
    expect(owner.statusCode).toBe(200);
    expect(owner.json()).toEqual({
      userId: seedUser('miaWalker').id,
      email: seedUser('miaWalker').email,
      displayName: 'Mia Walker',
      role: 'owner',
      clinicId: north(),
      clinicName: seedClinic('northPaws').name,
      isManager: false,
      isActive: true,
    });
    const manager = await app.inject({
      method: 'GET',
      url: url(seedUser('annJames').id),
      headers: service(),
    });
    expect(manager.json()).toMatchObject({ role: 'vet', isManager: true });
    const admin = await app.inject({ method: 'GET', url: url(seedUser('admin').id), headers: service() });
    expect(admin.json()).toMatchObject({ role: 'admin', clinicId: null, clinicName: null });
    expect((await app.inject({ method: 'GET', url: url(UNKNOWN), headers: service() })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: url(UNKNOWN) })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url: url(UNKNOWN), headers: authHeader(app, 'miaWalker') }))
        .statusCode,
    ).toBe(403);
  });

  it('drafts a campaign for an administrator or the clinic manager', async () => {
    const url = '/api/v1/campaigns/draft';
    const goal = 'remind owners whose vaccination is due';
    const admin = await app.inject({
      method: 'POST',
      url,
      headers: authHeader(app, 'admin'),
      payload: { clinicId: north(), goal },
    });
    expect(admin.statusCode, admin.body).toBe(200);
    expect(admin.json()).toEqual({
      name: 'Vaccination reminder',
      subject: 'Time for a vaccination check',
      body: expect.stringContaining('\n\n'),
      ctaLabel: 'Book appointment',
      ctaPath: `/portal/${seedClinic('northPaws').slug}/appointments/new`,
      audience: { vaccinationDue: true },
    });
    const manager = await app.inject({
      method: 'POST',
      url,
      headers: authHeader(app, 'annJames'),
      payload: { clinicId: north(), goal: 'summer news' },
    });
    expect(manager.statusCode).toBe(200);
    expect(manager.json()).toMatchObject({
      ctaPath: `/portal/${seedClinic('northPaws').slug}/pets`,
      audience: {},
    });

    const status = async (user: string, payload: Record<string, unknown>) =>
      (await app.inject({ method: 'POST', url, headers: authHeader(app, user), payload })).statusCode;
    expect(await status('benCarter', { clinicId: north(), goal })).toBe(403);
    expect(await status('miaWalker', { clinicId: north(), goal })).toBe(403);
    expect(await status('annJames', { clinicId: seedClinic('southTails').id, goal })).toBe(403);
    expect(await status('admin', { clinicId: UNKNOWN, goal })).toBe(404);
    expect(await status('admin', { clinicId: north(), goal: '' })).toBe(400);
    expect(await status('admin', { clinicId: north(), goal: '   ' })).toBe(400);
    expect(await status('admin', { clinicId: north(), goal: 'x'.repeat(301) })).toBe(400);
    expect((await app.inject({ method: 'POST', url, payload: { clinicId: north(), goal } })).statusCode).toBe(
      401,
    );
  });
});

describe('campaign audience in a demo sandbox', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
    await runSeed(app.deps.db, new RecordingProvider());
  });
  afterAll(async () => {
    await app.close();
  });

  it('includes Susan Davis among the owners whose vaccination is due', async () => {
    const [clinic] = await app.deps.db
      .select()
      .from(schema.clinics)
      .where(eq(schema.clinics.slug, 'demo-01'));
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/campaign-audience',
      headers: { authorization: `Bearer ${app.deps.tokens.signService()}` },
      payload: { clinicId: clinic?.id, filter: { vaccinationDue: true } },
    });
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json<Audience>();
    expect(body.clinicName).toBe(clinic?.name);
    expect(body.recipients.map((r) => r.displayName)).toContain('Susan Davis');
  });
});
