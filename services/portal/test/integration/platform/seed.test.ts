import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../fakes/recording-provider.js';
import * as schema from '../../../src/db/schema/index.js';
import { runSeed } from '../../../src/db/seed/index.js';
import { loadManifest } from '../../../src/db/seed/manifest.js';
import { buildTestApp } from '../../helpers/app.js';

describe('seed runner', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('seeds the fixed accounts with the given password instead of the published one', async () => {
    const m = loadManifest();
    const email = m.users['admin']?.email ?? '';
    const login = (password: string) =>
      app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password } });
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), {
      bulk: false,
      password: 'harbor-lamp-quiet-otter-91',
    });
    expect((await login('harbor-lamp-quiet-otter-91')).statusCode).toBe(200);
    expect((await login(m.password)).statusCode).toBe(401);
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
    expect((await login(m.password)).statusCode).toBe(200);
  });

  it('loads every manifest row and is idempotent', async () => {
    const m = loadManifest();
    const first = await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
    const second = await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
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
    const result = await runSeed(app.deps.db, new RecordingProvider());
    expect(result.appointments).toBeGreaterThan(9000);
    expect(result.appointments).toBeLessThan(14000);
    expect(result.pet_photos).toBeGreaterThan(300);
    expect(result.pets).toBe(1600);
    expect(result.records).toBeGreaterThan(1500);
    expect(result.clinics).toBe(14);
    expect(result.conversations).toBeGreaterThan(55);
    expect(result.assistant_conversations).toBeGreaterThan(35);
    expect(result.assistant_messages).toBe(result.assistant_conversations * 2);
    expect(result.notifications).toBeGreaterThan(150);
    expect(result.demo_sandboxes).toBe(10);
    const overlaps = await app.deps.db.execute(sql`
      select count(*)::int as n from appointments a
      join appointments b on a.vet_user_id = b.vet_user_id and a.id < b.id
        and a.starts_at < b.ends_at and b.starts_at < a.ends_at
        and a.status not in ('cancelled') and b.status not in ('cancelled')`);
    expect(overlaps.rows[0]).toEqual({ n: 0 });
    const managers = await app.deps.db.execute(
      sql`select count(distinct clinic_id)::int as n from users where is_manager and role = 'vet'`,
    );
    expect(managers.rows[0]).toEqual({ n: 14 });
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
    expect(sandboxStates.rows[0]).toEqual({ requested: 10, soon: 10, overdue: 10, threads: 10 });
    const [sandboxVet] = await app.deps.db
      .execute<{ email: string }>(
        sql`select u.email from demo_sandboxes s join users u on u.id = s.vet_user_id limit 1`,
      )
      .then((query) => query.rows);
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
    const perClinic = await app.deps.db.execute<{ pets: number; appointments: number; threads: number }>(sql`
      select
        (select count(*) from pets p where p.clinic_id = c.id)::int as pets,
        (select count(*) from appointments a where a.clinic_id = c.id)::int as appointments,
        (select count(*) from conversations t where t.clinic_id = c.id)::int as threads
      from clinics c where not exists (select 1 from demo_sandboxes s where s.clinic_id = c.id)`);
    expect(perClinic.rows).toHaveLength(4);
    for (const row of perClinic.rows) {
      expect(row.pets).toBe(100);
      expect(row.appointments).toBeLessThan(1000);
      expect(row.threads).toBeGreaterThanOrEqual(5);
      expect(row.threads).toBeLessThanOrEqual(8);
    }
    const sandboxThreads = await app.deps.db.execute(sql`
      select count(*)::int as n from demo_sandboxes s
      where (select count(*) from conversations c where c.clinic_id = s.clinic_id) = 5`);
    expect(sandboxThreads.rows[0]).toEqual({ n: 10 });
    const chats = await app.deps.db.execute(sql`
      select count(*)::int as n from assistant_messages where role = 'assistant' and jsonb_array_length(citations) = 0`);
    expect(chats.rows[0]).toEqual({ n: 0 });
    for (const [key, u] of Object.entries(loadManifest().users)) {
      const [row] = await app.deps.db
        .select({ n: count() })
        .from(schema.notifications)
        .where(and(eq(schema.notifications.recipientUserId, u.id), isNull(schema.notifications.readAt)));
      expect(row?.n, key).toBe(u.expectedUnread);
    }
    const kinds = await app.deps.db.execute<{ kind: string }>(
      sql`select distinct kind::text as kind from notifications order by 1`,
    );
    expect(kinds.rows.map((r) => r.kind)).toEqual(
      expect.arrayContaining([
        'appointment.completed',
        'appointment.confirmed',
        'appointment.requested',
        'message.received',
        'vaccination.due',
      ]),
    );
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
  }, 60_000);

  it('creates two separate accounts for the same email at two clinics (rows 7 and 9 of 16.3)', async () => {
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
    const m = loadManifest();
    const north = m.users['samRiversNorth'];
    const south = m.users['samRiversSouth'];
    expect(north?.email).toBe(south?.email);
    const rows = await app.deps.db.select().from(schema.users).where(eq(schema.users.email, north!.email));
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.clinicId)).size).toBe(2);
  });

  it('seeds the unread counts of section 16.3', async () => {
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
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
    await runSeed(app.deps.db, new RecordingProvider(), new Date(), { bulk: false });
    const rows = await app.deps.db
      .select({ petClinic: schema.pets.clinicId, ownerClinic: schema.owners.clinicId })
      .from(schema.pets)
      .innerJoin(schema.owners, eq(schema.owners.id, schema.pets.ownerId));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.petClinic).toBe(r.ownerClinic);
  });
});
