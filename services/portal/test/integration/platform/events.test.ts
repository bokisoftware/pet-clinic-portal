import { readdirSync, readFileSync } from 'node:fs';
import addFormats from 'ajv-formats';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OutgoingMessage } from '../../../src/common/events/kafka.js';
import {
  DEAD_AFTER_ATTEMPTS,
  OutboxRepository,
} from '../../../src/features/platform-events/outbox.repository.js';
import * as schema from '../../../src/db/schema/index.js';
import type { CloudEvent } from '../../../src/db/schema/outbox.js';
import { OutboxRelay } from '../../../src/jobs/outbox-relay.job.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

const CONTRACTS = new URL('../../../../contracts/events/', import.meta.url);

function loadSchema(name: string): object {
  const parsed: unknown = JSON.parse(readFileSync(new URL(name, CONTRACTS), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null) throw new Error(`${name} is not a schema`);
  return parsed;
}

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);
const validateEnvelope = ajv.compile(loadSchema('envelope.schema.json'));
const validateAppointment = ajv.compile(loadSchema('appointment.v1.schema.json'));
const validateRecord = ajv.compile(loadSchema('record.created.v1.schema.json'));
const validatePet = ajv.compile(loadSchema('pet.v1.schema.json'));
const validateMessage = ajv.compile(loadSchema('message.sent.v1.schema.json'));
const validateReminder = ajv.compile(loadSchema('appointment.reminder.v1.schema.json'));
const validateRead = ajv.compile(loadSchema('notification.read.v1.schema.json'));

function assertMatchesContract(envelope: CloudEvent): void {
  expect(validateEnvelope(envelope), JSON.stringify(validateEnvelope.errors)).toBe(true);
  const validateData =
    envelope.type === 'petportal.appointment.reminder.v1'
      ? validateReminder
      : envelope.type === 'petportal.notification.read.v1'
        ? validateRead
        : envelope.type.startsWith('petportal.appointment.')
          ? validateAppointment
          : envelope.type.startsWith('petportal.pet.')
            ? validatePet
            : envelope.type.startsWith('petportal.message.')
              ? validateMessage
              : validateRecord;
  expect(validateData(envelope.data), JSON.stringify(validateData.errors)).toBe(true);
}

describe('domain events through the transactional outbox', () => {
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

  async function outbox(): Promise<(typeof schema.outboxEvents.$inferSelect)[]> {
    return app.deps.db.select().from(schema.outboxEvents).orderBy(schema.outboxEvents.sequence);
  }

  it('every seeded appointment and record produces one event that matches the shared contract', async () => {
    const events = await outbox();
    const m = manifest();
    expect(events.filter((e) => e.topic === 'petportal.appointments')).toHaveLength(
      Object.keys(m.appointments).length,
    );
    expect(events.filter((e) => e.topic === 'petportal.records')).toHaveLength(Object.keys(m.records).length);
    expect(events.filter((e) => e.topic === 'petportal.pets')).toHaveLength(Object.keys(m.pets).length);
    const reminders = await app.deps.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.kind, 'appointment.reminder'));
    expect(reminders.length).toBeGreaterThan(0);
    expect(events.filter((e) => e.topic === 'petportal.notifications')).toHaveLength(reminders.length);
    for (const event of events) {
      assertMatchesContract(event.envelope);
      expect(event.messageKey).toBe(event.envelope.subject);
      expect(event.envelope.data['status'] ?? 'record').not.toBeUndefined();
    }
    const completed = events.find((e) => e.envelope.subject === m.appointments['maxEarCompleted']);
    expect(completed?.envelope.type).toBe('petportal.appointment.completed.v1');
    expect(completed?.envelope.data).toMatchObject({
      petName: 'Max',
      species: 'dog',
      clinicTimezone: 'Europe/Berlin',
    });
  });

  it('a status change through the API adds an event in the same transaction; other updates add none', async () => {
    const id = manifest().appointments['maxFollowUpRequested'] ?? '';
    const before = (await outbox()).length;
    const confirm = await app.inject({
      method: 'POST',
      url: `/api/v1/appointments/${id}/confirm`,
      headers: authHeader(app, 'annJames'),
    });
    expect(confirm.statusCode).toBe(200);
    const after = await outbox();
    expect(after).toHaveLength(before + 1);
    const last = after.at(-1);
    expect(last?.envelope.type).toBe('petportal.appointment.confirmed.v1');
    expect(last?.envelope.subject).toBe(id);
    if (last) assertMatchesContract(last.envelope);

    await app.deps.db
      .update(schema.appointments)
      .set({ reason: 'Changed reason' })
      .where(eq(schema.appointments.id, id));
    expect(await outbox()).toHaveLength(before + 1);
  });

  it('a pet change that matters adds a pet.updated event; a microchip change adds none', async () => {
    const petId = manifest().pets['max']?.id ?? '';
    const before = (await outbox()).length;
    await app.deps.db.update(schema.pets).set({ name: 'Maximus' }).where(eq(schema.pets.id, petId));
    const after = await outbox();
    expect(after).toHaveLength(before + 1);
    const last = after.at(-1);
    expect(last).toMatchObject({ topic: 'petportal.pets', messageKey: petId });
    expect(last?.envelope).toMatchObject({
      type: 'petportal.pet.updated.v1',
      data: { name: 'Maximus', archivedAt: null },
    });
    if (last) assertMatchesContract(last.envelope);
    await app.deps.db.update(schema.pets).set({ archivedAt: new Date() }).where(eq(schema.pets.id, petId));
    const archived = (await outbox()).at(-1);
    expect(archived?.envelope.data['archivedAt']).toEqual(expect.any(String));
    if (archived) assertMatchesContract(archived.envelope);
    await app.deps.db.update(schema.pets).set({ microchip: '999' }).where(eq(schema.pets.id, petId));
    expect(await outbox()).toHaveLength(before + 2);
  });

  it('a failed write leaves no event behind', async () => {
    const before = (await outbox()).length;
    await expect(
      app.deps.db.transaction(async (tx) => {
        await tx
          .update(schema.appointments)
          .set({ status: 'cancelled' })
          .where(eq(schema.appointments.id, manifest().appointments['maxFollowUpRequested'] ?? ''));
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');
    expect(await outbox()).toHaveLength(before);
  });

  it('the relay publishes pending events in order and marks them published', async () => {
    const repo = new OutboxRepository(app.deps.db);
    const sent: OutgoingMessage[] = [];
    const relay = new OutboxRelay(
      repo,
      { publish: async (messages) => void sent.push(...messages) },
      { info: () => undefined, warn: () => undefined, error: () => undefined },
      { pollMs: 10, batchSize: 7 },
    );
    const pending = await repo.countPending();
    expect(await relay.drainOnce()).toBe(pending);
    expect(sent).toHaveLength(pending);
    expect(await repo.countPending()).toBe(0);
    const unpublished = await app.deps.db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.outboxEvents)
      .where(isNull(schema.outboxEvents.publishedAt));
    expect(unpublished[0]?.n).toBe(0);
    const sequences = (await outbox()).map((e) => e.envelope.id);
    expect(sent.map((m) => (JSON.parse(m.value) as { id: string }).id)).toEqual(sequences);
  });

  it('a failed publish keeps the batch pending and charges the error to that batch', async () => {
    const repo = new OutboxRepository(app.deps.db);
    const pending = await repo.countPending();
    await expect(
      repo.publishPending(5, async () => {
        throw new Error('broker down');
      }),
    ).rejects.toThrow('broker down');
    expect(await repo.countPending()).toBe(pending);
    const events = await outbox();
    expect(events.slice(0, 5).every((e) => e.attempts === 1 && e.lastError === 'broker down')).toBe(true);
    expect(events[5]?.attempts).toBe(0);
  });

  it('isolates a poison event after repeated failures and parks it so the rest moves on', async () => {
    const repo = new OutboxRepository(app.deps.db);
    const [poison] = await outbox();
    const failing = async (events: { id: string }[]) => {
      if (events.some((event) => event.id === poison?.id)) throw new Error('message too large');
    };
    for (let attempt = 0; attempt < DEAD_AFTER_ATTEMPTS; attempt++)
      await repo.publishPending(50, failing).catch(() => undefined);
    const parked = (await outbox()).find((event) => event.id === poison?.id);
    expect(parked?.deadAt).not.toBeNull();
    expect(parked?.publishedAt).toBeNull();
    const remaining = await repo.countPending();
    expect(remaining).toBeGreaterThan(0);
    expect((await repo.publishPending(50, failing)).published).toBe(remaining);
    expect(await repo.countPending()).toBe(0);
  });

  it('only one relay publishes at a time', async () => {
    const repo = new OutboxRepository(app.deps.db);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const holder = app.deps.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('petportal.outbox.relay'))`);
      await held;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await repo.publishPending(10, async () => undefined)).toEqual({ published: 0 });
    release();
    await holder;
    expect((await repo.publishPending(10, async () => undefined)).published).toBe(10);
  });

  it('deletes published and consumed history older than the cut-off', async () => {
    const repo = new OutboxRepository(app.deps.db);
    await repo.publishPending(3, async () => undefined);
    await repo.markConsumed('00000000-0000-4000-8000-00000000e002', 'petportal.invoice.issued.v1');
    await app.deps.db.execute(
      sql`update outbox_events set published_at = now() - interval '8 days' where published_at is not null`,
    );
    await app.deps.db.execute(sql`update consumed_events set consumed_at = now() - interval '8 days'`);
    const removed = await repo.deleteHistory(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
    expect(removed).toEqual({ published: 3, consumed: 1 });
  });

  it('remembers consumed events so a redelivery is skipped', async () => {
    const repo = new OutboxRepository(app.deps.db);
    const id = '00000000-0000-4000-8000-00000000e001';
    expect(await repo.markConsumed(id, 'petportal.invoice.issued.v1')).toBe(true);
    expect(await repo.markConsumed(id, 'petportal.invoice.issued.v1')).toBe(false);
  });

  it('the contract examples validate against their schemas', () => {
    const examples = readdirSync(new URL('examples/', CONTRACTS)).filter((f) => f.endsWith('.json'));
    expect(examples.length).toBeGreaterThan(0);
    for (const file of examples) {
      const parsed: unknown = JSON.parse(readFileSync(new URL(`examples/${file}`, CONTRACTS), 'utf8'));
      expect(validateEnvelope(parsed), `${file}: ${JSON.stringify(validateEnvelope.errors)}`).toBe(true);
    }
  });

  it('copies the traceparent the SQL commenter adds to a statement into the outbox row', async () => {
    const traceparent = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
    const pet = seedPet('max').id;
    await app.deps.db.execute(
      sql.raw(`update pets set name = 'Maximus' where id = '${pet}' /*traceparent='${traceparent}'*/`),
    );
    const events = await outbox();
    expect(events.at(-1)).toMatchObject({ topic: 'petportal.pets', traceparent });
    await app.deps.db.execute(sql.raw(`update pets set name = 'Max' where id = '${pet}'`));
    expect((await outbox()).at(-1)?.traceparent).toBeNull();
  });

  it('never marks an event dead while the broker is unreachable', async () => {
    const repo = new OutboxRepository(app.deps.db);
    const outage = Object.assign(new Error('connect ECONNREFUSED'), { name: 'KafkaJSConnectionError' });
    for (let attempt = 0; attempt < DEAD_AFTER_ATTEMPTS + 2; attempt++)
      await repo
        .publishPending(
          50,
          async () => {
            throw outage;
          },
          (error) => error === outage,
        )
        .catch(() => undefined);
    const rows = await app.deps.db.select().from(schema.outboxEvents);
    expect(rows.some((row) => row.deadAt !== null)).toBe(false);
    expect(rows.some((row) => row.attempts >= DEAD_AFTER_ATTEMPTS)).toBe(true);
  });

  it('a new appointment reminder notification adds a reminder event with the clinic and the pet', async () => {
    const appointmentId = manifest().appointments['lunaCheckupConfirmed'] ?? '';
    await app.deps.db.insert(schema.notifications).values({
      clinicId: seedClinic('northPaws').id,
      recipientUserId: seedUser('samRiversNorth').id,
      kind: 'appointment.reminder',
      title: 'Reminder',
      body: 'Soon',
      data: { appointmentId, petId: seedPet('luna').id },
    });
    const last = (await outbox()).at(-1);
    expect(last).toMatchObject({ topic: 'petportal.notifications', messageKey: appointmentId });
    expect(last?.envelope.type).toBe('petportal.appointment.reminder.v1');
    expect(last?.envelope.data).toMatchObject({
      appointmentId,
      clinicId: seedClinic('northPaws').id,
      clinicName: seedClinic('northPaws').name,
      clinicTimezone: 'Europe/Berlin',
      petId: seedPet('luna').id,
      petName: 'Luna',
      ownerUserId: seedUser('samRiversNorth').id,
    });
    if (last) assertMatchesContract(last.envelope);

    const before = (await outbox()).length;
    await app.deps.db.insert(schema.notifications).values({
      clinicId: seedClinic('northPaws').id,
      recipientUserId: seedUser('samRiversNorth').id,
      kind: 'appointment.reminder',
      title: 'Reminder',
      body: 'Unknown appointment',
      data: { appointmentId: '00000000-0000-4000-8000-0000000000ff' },
    });
    expect(await outbox()).toHaveLength(before);
  });

  async function campaignNotification(deliveryId: string) {
    const [row] = await app.deps.db
      .insert(schema.notifications)
      .values({
        clinicId: seedClinic('northPaws').id,
        recipientUserId: seedUser('miaWalker').id,
        kind: 'campaign.message',
        title: 'Time for a vaccination check',
        body: 'Book a visit.',
        data: {
          deliveryId,
          campaignId: '00000000-0000-4000-8000-00000000c001',
          title: 'Time for a vaccination check',
          body: 'Book a visit.',
          link: null,
        },
      })
      .returning();
    if (!row) throw new Error('notification not inserted');
    return row;
  }

  const readEvents = async () =>
    (await outbox()).filter((e) => e.envelope.type === 'petportal.notification.read.v1');

  it('marking a campaign message read adds one notification.read event; reading it again adds none', async () => {
    const deliveryId = '00000000-0000-4000-8000-00000000d001';
    const notification = await campaignNotification(deliveryId);
    const read = () =>
      app.inject({
        method: 'POST',
        url: `/api/v1/notifications/${notification.id}/read`,
        headers: authHeader(app, 'miaWalker'),
      });
    expect((await read()).statusCode).toBe(200);
    const events = await readEvents();
    expect(events).toHaveLength(1);
    const event = events[0];
    expect(event).toMatchObject({ topic: 'petportal.notifications', messageKey: notification.id });
    expect(event?.envelope.data).toMatchObject({
      notificationId: notification.id,
      userId: seedUser('miaWalker').id,
      deliveryId,
    });
    if (event) assertMatchesContract(event.envelope);
    await read();
    expect(await readEvents()).toHaveLength(1);
  });

  it('read-all adds one event per unread campaign message and none for other kinds', async () => {
    await campaignNotification('00000000-0000-4000-8000-00000000d002');
    await campaignNotification('00000000-0000-4000-8000-00000000d003');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/notifications/read-all',
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ marked: number }>().marked).toBeGreaterThan(2);
    const events = await readEvents();
    expect(events.map((e) => e.envelope.data['deliveryId']).sort()).toEqual([
      '00000000-0000-4000-8000-00000000d002',
      '00000000-0000-4000-8000-00000000d003',
    ]);
    for (const event of events) assertMatchesContract(event.envelope);
  });
});
