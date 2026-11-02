import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeProvider } from '../../src/common/ai/providers/fake.provider.js';
import * as schema from '../../src/domain/schema/index.js';
import { runSeed } from '../../src/domain/seed/index.js';
import { loadManifest } from '../../src/domain/seed/manifest.js';
import { buildTestApp } from '../helpers/app.js';

describe('seed runner', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('loads every manifest row and is idempotent', async () => {
    const m = loadManifest();
    const first = await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
    const second = await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
    expect(second).toEqual(first);
    expect(first.clinics).toBe(Object.keys(m.clinics).length);
    expect(first.users).toBe(Object.keys(m.users).length);
    expect(first.owners).toBe(Object.keys(m.owners).length);
    expect(first.pets).toBe(Object.keys(m.pets).length);
    expect(first.records).toBe(Object.keys(m.records).length);
    expect(first.appointments).toBe(Object.keys(m.appointments).length);
    expect(first.notifications).toBe(Object.keys(m.notifications).length);
    expect(first.knowledge_articles).toBe(Object.keys(m.knowledgeArticles).length);
    expect(first.knowledge_chunks).toBeGreaterThanOrEqual(first.knowledge_articles);

    const [users] = await app.deps.db.select({ n: count() }).from(schema.users);
    expect(users?.n).toBe(first.users);
  });

  it('loads the generated demo data on top of the fixtures without double-booking any vet', async () => {
    const result = await runSeed(app.deps.db, new FakeProvider());
    expect(result.appointments).toBeGreaterThan(3000);
    expect(result.records).toBeGreaterThan(5000);
    expect(result.clinics).toBe(44);
    expect(result.demo_sandboxes).toBe(40);
    const overlaps = await app.deps.db.execute(sql`
      select count(*)::int as n from appointments a
      join appointments b on a.vet_user_id = b.vet_user_id and a.id < b.id
        and a.starts_at < b.ends_at and b.starts_at < a.ends_at
        and a.status not in ('cancelled') and b.status not in ('cancelled')`);
    expect(overlaps.rows[0]).toEqual({ n: 0 });
    const managers = await app.deps.db.execute(
      sql`select count(distinct clinic_id)::int as n from users where is_manager and role = 'vet'`,
    );
    expect(managers.rows[0]).toEqual({ n: 44 });
    const sandboxStates = await app.deps.db.execute(sql`
      select
        count(*) filter (where exists (
          select 1 from appointments a where a.clinic_id = s.clinic_id and a.status = 'requested'))::int as requested,
        count(*) filter (where exists (
          select 1 from appointments a where a.clinic_id = s.clinic_id and a.status = 'confirmed'
            and a.starts_at between now() and now() + interval '48 hours'))::int as soon,
        count(*) filter (where exists (
          select 1 from records r where r.clinic_id = s.clinic_id and r.kind = 'vaccination'
            and (r.data->>'nextDueAt')::date < current_date))::int as overdue,
        count(*) filter (where exists (
          select 1 from conversations c where c.clinic_id = s.clinic_id and c.status = 'open'))::int as threads
      from demo_sandboxes s`);
    expect(sandboxStates.rows[0]).toEqual({ requested: 40, soon: 40, overdue: 40, threads: 40 });
    const [sandboxVet] = await app.deps.db
      .execute<{ email: string }>(
        sql`select u.email from demo_sandboxes s join users u on u.id = s.vet_user_id limit 1`,
      )
      .then((result) => result.rows);
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: sandboxVet?.email, password: loadManifest().password },
    });
    expect(login.statusCode).toBe(401);
    const futureHistory = await app.deps.db.execute(
      sql`select count(*)::int as n from appointments where status in ('completed', 'no_show') and starts_at > now()`,
    );
    expect(futureHistory.rows[0]).toEqual({ n: 0 });
    await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
  }, 60_000);

  it('creates two separate accounts for the same email at two clinics (rows 7 and 9 of 16.3)', async () => {
    await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
    const m = loadManifest();
    const north = m.users['samRiversNorth'];
    const south = m.users['samRiversSouth'];
    expect(north?.email).toBe(south?.email);
    const rows = await app.deps.db.select().from(schema.users).where(eq(schema.users.email, north!.email));
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.clinicId)).size).toBe(2);
  });

  it('seeds the unread counts of section 16.3', async () => {
    await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
    const m = loadManifest();
    for (const [key, u] of Object.entries(m.users)) {
      const [row] = await app.deps.db
        .select({ n: count() })
        .from(schema.notifications)
        .where(and(eq(schema.notifications.recipientUserId, u.id), isNull(schema.notifications.readAt)));
      expect(row?.n, key).toBe(u.expectedUnread);
    }
  });

  it('gives every pet the clinic of its owner', async () => {
    await runSeed(app.deps.db, new FakeProvider(), new Date(), { bulk: false });
    const rows = await app.deps.db
      .select({ petClinic: schema.pets.clinicId, ownerClinic: schema.owners.clinicId })
      .from(schema.pets)
      .innerJoin(schema.owners, eq(schema.owners.id, schema.pets.ownerId));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.petClinic).toBe(r.ownerClinic);
  });
});
