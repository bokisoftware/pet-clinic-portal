import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { count, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { createProvider } from '../../common/ai/create-provider.js';
import { embedArticle } from '../../common/ai/embeddings.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { loadConfig, type Config } from '../../common/config.js';
import { createLogger } from '../../common/observability/logger.js';
import { createDb, type Db } from '../connection.js';
import * as schema from '../schema/index.js';
import { appointmentRows } from './data/appointments.js';
import { clinicRows } from './data/clinics.js';
import { conversationRows, type ConversationSeed } from './data/conversations.js';
import {
  assistantChatRows,
  generatedConversationRows,
  generatedNotificationRows,
  type AssistantSeed,
} from './data/extras.js';
import { generatedRows, loadGenerated, sandboxRows, type GeneratedData } from './data/generated.js';
import { knowledgeRows } from './data/knowledge.js';
import { medicationRows } from './data/medications.js';
import { notificationRows } from './data/notifications.js';
import { ownerRows } from './data/owners.js';
import { petRows } from './data/pets.js';
import { photoRows } from './data/photos.js';
import { recordRows } from './data/records.js';
import { sandboxConversationRows, sandboxPoolRows } from './data/sandboxes.js';
import { userRows } from './data/users.js';
import { loadManifest, type Manifest } from './manifest.js';

const TABLES_IN_ORDER = [
  'clinics',
  'users',
  'owners',
  'pets',
  'pet_photos',
  'records',
  'appointments',
  'notifications',
  'knowledge_articles',
  'knowledge_chunks',
  'conversations',
  'messages',
  'assistant_conversations',
  'assistant_messages',
  'demo_sandboxes',
] as const;

export type SeedResult = Record<(typeof TABLES_IN_ORDER)[number], number>;

export async function truncateAll(db: Db): Promise<void> {
  const list = TABLES_IN_ORDER.map((table) => `"${table}"`).join(', ');
  await db.execute(
    sql.raw(
      `TRUNCATE TABLE ${list}, demo_sessions, demo_ip_usage, outbox_events, consumed_events, rate_limit_hits RESTART IDENTITY CASCADE`,
    ),
  );
}

const INSERT_CHUNK = 1000;
const PHOTO_CHUNK = 20;

async function insertInChunks<T extends PgTable>(
  db: Db,
  table: T,
  rows: T['$inferInsert'][],
  size = INSERT_CHUNK,
): Promise<void> {
  for (let index = 0; index < rows.length; index += size)
    await db.insert(table).values(rows.slice(index, index + size));
}

export type SeedOptions = { bulk: boolean; password?: string | null };

type Hashes = { password: string; sandboxPassword: string };

export type SeedPlan = { now: Date; bulk: boolean; hashes: Hashes };

type BaseRows = Pick<
  SeedRows,
  'clinics' | 'users' | 'owners' | 'pets' | 'photos' | 'records' | 'appointments'
> & {
  timezoneOf: (clinicId: string) => string;
};

export type SeedRows = {
  clinics: schema.NewClinic[];
  users: schema.NewUser[];
  owners: schema.NewOwner[];
  pets: schema.NewPet[];
  photos: schema.NewPetPhoto[];
  records: schema.NewRecord[];
  appointments: schema.NewAppointment[];
  notifications: schema.NewNotification[];
  threads: ConversationSeed;
  chats: AssistantSeed;
  pool: ReturnType<typeof sandboxPoolRows>;
  articles: schema.NewKnowledgeArticle[];
};

const NO_ROWS = { clinics: [], users: [], owners: [], pets: [], appointments: [], records: [] };

function baseRows(manifest: Manifest, generated: GeneratedData, { now, bulk, hashes }: SeedPlan): BaseRows {
  const fixedClinics = clinicRows(manifest);
  const fixedAppointments = appointmentRows(manifest, now);
  const timezones = new Map(
    [...fixedClinics, ...generated.clinics, ...generated.sandboxes.clinics].map(
      (clinic) => [clinic.id ?? '', clinic.timezone] as const,
    ),
  );
  const timezoneOf = (clinicId: string) => {
    const zone = timezones.get(clinicId);
    if (zone === undefined) throw new Error(`seed: no clinic ${clinicId} for generated rows`);
    return zone;
  };
  const showcase = bulk
    ? generatedRows(generated, { now, timezoneOf, passwordHash: hashes.password }, fixedAppointments)
    : { ...NO_ROWS, managerIds: generated.managers };
  const sandbox = bulk
    ? sandboxRows(generated.sandboxes, { now, timezoneOf, passwordHash: hashes.sandboxPassword })
    : NO_ROWS;
  const owners = [...ownerRows(manifest), ...showcase.owners, ...sandbox.owners];
  const allPets = [...petRows(manifest), ...showcase.pets, ...sandbox.pets];
  const photos = photoRows(allPets, owners, now, {
    keep: new Set([
      ...petRows(manifest).map((pet) => pet.id ?? ''),
      ...(bulk ? generated.sandboxes.pool.map((entry) => entry.anomalyPetId) : []),
    ]),
    skip: new Set(bulk ? generated.sandboxes.pool.map((entry) => entry.threadPetId) : []),
  });
  const withPhoto = new Set(photos.map((photo) => photo.petId));
  return {
    timezoneOf,
    clinics: [...fixedClinics, ...showcase.clinics, ...sandbox.clinics],
    users: [
      ...userRows(manifest, hashes.password, new Set(showcase.managerIds)),
      ...showcase.users,
      ...sandbox.users,
    ],
    owners,
    photos,
    pets: allPets.map((pet) => (withPhoto.has(pet.id ?? '') ? { ...pet, photoUpdatedAt: now } : pet)),
    records: [...recordRows(manifest, now), ...showcase.records, ...sandbox.records],
    appointments: [...fixedAppointments, ...showcase.appointments, ...sandbox.appointments],
  };
}

function threadRows(
  manifest: Manifest,
  generated: GeneratedData,
  now: Date,
  bulk: boolean,
): ConversationSeed {
  const empty: ConversationSeed = { conversations: [], messages: [], reads: [] };
  const seeds = [
    conversationRows(manifest, now),
    bulk ? sandboxConversationRows(generated.sandboxes, now) : empty,
    bulk
      ? generatedConversationRows([...generated.conversations, ...generated.sandboxes.conversations], now)
      : empty,
  ];
  return {
    conversations: seeds.flatMap((thread) => thread.conversations),
    messages: seeds.flatMap((thread) => thread.messages),
    reads: seeds.flatMap((thread) => thread.reads),
  };
}

export function seedRows(manifest: Manifest, plan: SeedPlan): SeedRows {
  const { now, bulk } = plan;
  const generated = loadGenerated();
  const base = baseRows(manifest, generated, plan);
  const { timezoneOf, ...rows } = base;
  const threads = threadRows(manifest, generated, now, bulk);
  const articles = knowledgeRows(manifest);
  const fixedNotifications = notificationRows(manifest, now, rows.appointments, rows.records);
  const generatedNotifications = bulk
    ? generatedNotificationRows({
        ...rows,
        conversations: threads,
        existing: fixedNotifications,
        fixedUserIds: new Set(Object.values(manifest.users).map((user) => user.id)),
        now,
      })
    : [];
  const chats = bulk
    ? assistantChatRows([...generated.assistantChats, ...generated.sandboxes.assistantChats], {
        now,
        timezoneOf,
        articleTitles: new Map(articles.map((article) => [article.id ?? '', article.title])),
        records: new Map(rows.records.map((record) => [record.id ?? '', record])),
      })
    : { conversations: [], messages: [] };
  return {
    ...rows,
    notifications: [...fixedNotifications, ...generatedNotifications],
    threads,
    chats,
    pool: bulk ? sandboxPoolRows(generated.sandboxes) : [],
    articles,
  };
}

async function knowledgeChunks(provider: ModelProvider, articles: schema.NewKnowledgeArticle[]) {
  const chunks: schema.NewKnowledgeChunk[] = [];
  for (const article of articles)
    for (const chunk of await embedArticle(provider, article.body))
      chunks.push({
        articleId: article.id ?? '',
        chunkIndex: chunk.index,
        content: chunk.content,
        embedding: chunk.embedding,
      });
  return chunks;
}

async function writeRows(db: Db, rows: SeedRows, chunks: schema.NewKnowledgeChunk[]): Promise<void> {
  const drugs = medicationRows();
  await db.transaction(async (tx) => {
    await truncateAll(tx);
    await insertInChunks(tx, schema.clinics, rows.clinics);
    await insertInChunks(tx, schema.users, rows.users);
    await insertInChunks(tx, schema.owners, rows.owners);
    await insertInChunks(tx, schema.pets, rows.pets);
    await insertInChunks(tx, schema.petPhotos, rows.photos, PHOTO_CHUNK);
    await insertInChunks(tx, schema.records, rows.records);
    await insertInChunks(tx, schema.appointments, rows.appointments);
    await insertInChunks(tx, schema.notifications, rows.notifications);
    await insertInChunks(tx, schema.conversations, rows.threads.conversations);
    await insertInChunks(tx, schema.messages, rows.threads.messages);
    await insertInChunks(tx, schema.conversationReads, rows.threads.reads);
    await insertInChunks(tx, schema.assistantConversations, rows.chats.conversations);
    await insertInChunks(tx, schema.assistantMessages, rows.chats.messages);
    if (rows.pool.length > 0) await tx.insert(schema.demoSandboxes).values(rows.pool);
    const [{ known } = { known: 0 }] = await tx.select({ known: count() }).from(schema.medications);
    if (known !== drugs.length) {
      await tx.delete(schema.medications);
      await insertInChunks(tx, schema.medications, drugs);
    }
    await tx.insert(schema.knowledgeArticles).values(rows.articles);
    if (chunks.length > 0) await tx.insert(schema.knowledgeChunks).values(chunks);
  });
}

export async function runSeed(
  db: Db,
  provider: ModelProvider,
  now: Date = new Date(),
  options: SeedOptions = { bulk: true },
): Promise<SeedResult> {
  const manifest = loadManifest();
  const hashes = {
    password: await bcrypt.hash(options.password ?? manifest.password, 10),
    sandboxPassword: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
  };
  const rows = seedRows(manifest, { now, bulk: options.bulk, hashes });
  const chunks = await knowledgeChunks(provider, rows.articles);
  await writeRows(db, rows, chunks);
  return {
    clinics: rows.clinics.length,
    users: rows.users.length,
    owners: rows.owners.length,
    pets: rows.pets.length,
    pet_photos: rows.photos.length,
    records: rows.records.length,
    appointments: rows.appointments.length,
    notifications: rows.notifications.length,
    knowledge_articles: rows.articles.length,
    knowledge_chunks: chunks.length,
    conversations: rows.threads.conversations.length,
    messages: rows.threads.messages.length,
    assistant_conversations: rows.chats.conversations.length,
    assistant_messages: rows.chats.messages.length,
    demo_sandboxes: rows.pool.length,
  };
}

async function main(config: Config): Promise<void> {
  const log = createLogger(config, 'seed');
  if (config.env === 'production') {
    log.error('refusing to seed: NODE_ENV=production');
    process.exit(1);
  }
  const { db, close } = createDb(config.databaseUrl);
  try {
    const result = await runSeed(db, createProvider(config.ai, {}), new Date(), {
      bulk: true,
      password: config.seedPassword,
    });
    log.info(result, 'seed complete');
  } finally {
    await close();
  }
}

const isCli = process.argv[1] !== undefined && /seed[\\/]index\.(ts|js)$/.test(process.argv[1]);
if (isCli) {
  main(loadConfig()).catch((err: unknown) => {
    process.stderr.write(`seed failed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
    process.exit(1);
  });
}
