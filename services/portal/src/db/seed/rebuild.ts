import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import type { Db } from '../connection.js';
import * as schema from '../schema/index.js';
import { seedRows } from './index.js';
import { loadManifest } from './manifest.js';

export type SandboxRebuild = { pets: number; appointments: number; records: number; messages: number };

const ids = (rows: { id?: string | undefined }[]): string[] =>
  rows.map((row) => row.id).filter((id): id is string => id !== undefined);

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function wipeClinic(
  tx: Tx,
  clinicId: string,
  keepOwners: string[],
  keepUsers: string[],
): Promise<void> {
  await tx.delete(schema.assistantConversations).where(eq(schema.assistantConversations.clinicId, clinicId));
  await tx.delete(schema.conversations).where(eq(schema.conversations.clinicId, clinicId));
  await tx.delete(schema.notifications).where(eq(schema.notifications.clinicId, clinicId));
  await tx.execute(sql`
    delete from record_explanations
    where record_id in (select id from records where clinic_id = ${clinicId})`);
  await tx.delete(schema.appointments).where(eq(schema.appointments.clinicId, clinicId));
  await tx.delete(schema.records).where(eq(schema.records.clinicId, clinicId));
  await tx.delete(schema.petPhotos).where(eq(schema.petPhotos.clinicId, clinicId));
  await tx.delete(schema.pets).where(eq(schema.pets.clinicId, clinicId));
  await tx
    .delete(schema.owners)
    .where(and(eq(schema.owners.clinicId, clinicId), notInArray(schema.owners.id, keepOwners)));
  await tx
    .delete(schema.users)
    .where(and(eq(schema.users.clinicId, clinicId), notInArray(schema.users.id, keepUsers)));
}

type Seeded = ReturnType<typeof seedRows>;

let cached: { hour: string; rows: Seeded } | null = null;
let placeholderHash: Promise<string> | null = null;

async function seededFor(now: Date): Promise<Seeded> {
  const hour = now.toISOString().slice(0, 13);
  if (cached?.hour === hour) return cached.rows;
  placeholderHash ??= bcrypt.hash(randomBytes(32).toString('hex'), 10);
  const passwordHash = await placeholderHash;
  await new Promise((resolve) => setImmediate(resolve));
  const rows = seedRows(loadManifest(), {
    now,
    bulk: true,
    hashes: { password: passwordHash, sandboxPassword: passwordHash },
  });
  cached = { hour, rows };
  return rows;
}

export async function rebuildSandbox(db: Db, clinicId: string, now: Date): Promise<SandboxRebuild> {
  const all = await seededFor(now);
  const here = <T extends { clinicId?: string | null | undefined }>(rows: T[]): T[] =>
    rows.filter((row) => row.clinicId === clinicId);
  const clinic = all.clinics.find((row) => row.id === clinicId);
  if (!clinic) throw new Error(`No seed for clinic ${clinicId}`);
  const users = here(all.users);
  const owners = here(all.owners);
  const pets = here(all.pets);
  const petIds = new Set(ids(pets));
  const photos = all.photos.filter((photo) => petIds.has(photo.petId));
  const records = here(all.records);
  const appointments = here(all.appointments);
  const notifications = here(all.notifications);
  const conversations = here(all.threads.conversations);
  const threadIds = new Set(ids(conversations));
  const messages = all.threads.messages.filter((message) => threadIds.has(message.conversationId));
  const reads = all.threads.reads.filter((read) => threadIds.has(read.conversationId));
  const chats = here(all.chats.conversations);
  const chatIds = new Set(ids(chats));
  const chatMessages = all.chats.messages.filter((message) => chatIds.has(message.conversationId));

  await db.transaction(async (tx) => {
    await wipeClinic(tx, clinicId, ids(owners), ids(users));
    const { id: _clinicId, ...clinicFields } = clinic;
    await tx
      .update(schema.clinics)
      .set({ ...clinicFields, aiOff: [], updatedAt: now })
      .where(eq(schema.clinics.id, clinicId));
    for (const user of users) {
      const { id: _id, passwordHash: _hash, ...fields } = user;
      await tx
        .insert(schema.users)
        .values(user)
        .onConflictDoUpdate({ target: schema.users.id, set: { ...fields, preferences: {} } });
    }
    for (const owner of owners) {
      const { id: _id, ...fields } = owner;
      await tx
        .insert(schema.owners)
        .values(owner)
        .onConflictDoUpdate({ target: schema.owners.id, set: fields });
    }
    if (pets.length > 0) await tx.insert(schema.pets).values(pets);
    if (photos.length > 0) await tx.insert(schema.petPhotos).values(photos);
    if (records.length > 0) await tx.insert(schema.records).values(records);
    if (appointments.length > 0) await tx.insert(schema.appointments).values(appointments);
    if (notifications.length > 0) await tx.insert(schema.notifications).values(notifications);
    if (conversations.length > 0) await tx.insert(schema.conversations).values(conversations);
    if (messages.length > 0) await tx.insert(schema.messages).values(messages);
    if (reads.length > 0) await tx.insert(schema.conversationReads).values(reads);
    if (chats.length > 0) await tx.insert(schema.assistantConversations).values(chats);
    if (chatMessages.length > 0) await tx.insert(schema.assistantMessages).values(chatMessages);
  });
  return {
    pets: pets.length,
    appointments: appointments.length,
    records: records.length,
    messages: messages.length,
  };
}
