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
import { assistantChatRows, generatedConversationRows, generatedNotificationRows } from './data/extras.js';
import { generatedRows, loadGenerated, sandboxRows } from './data/generated.js';
import { knowledgeRows } from './data/knowledge.js';
import { medicationRows } from './data/medications.js';
import { notificationRows } from './data/notifications.js';
import { ownerRows } from './data/owners.js';
import { petRows } from './data/pets.js';
import { photoRows } from './data/photos.js';
import { recordRows } from './data/records.js';
import { sandboxConversationRows, sandboxPoolRows } from './data/sandboxes.js';
import { userRows } from './data/users.js';
import { loadManifest } from './manifest.js';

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
  const list = TABLES_IN_ORDER.map((t) => `"${t}"`).join(', ');
  await db.execute(
    sql.raw(
      `TRUNCATE TABLE ${list}, demo_sessions, demo_ip_usage, outbox_events, consumed_events, rate_limit_hits RESTART IDENTITY CASCADE`,
    ),
  );
}

const INSERT_CHUNK = 1000;

async function insertInChunks<T extends PgTable>(db: Db, table: T, rows: T['$inferInsert'][]): Promise<void> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK)
    await db.insert(table).values(rows.slice(i, i + INSERT_CHUNK));
}

export type SeedOptions = { bulk: boolean };

export async function runSeed(
  db: Db,
  provider: ModelProvider,
  now: Date = new Date(),
  options: SeedOptions = { bulk: true },
): Promise<SeedResult> {
  const manifest = loadManifest();
  const passwordHash = await bcrypt.hash(manifest.password, 10);
  const sandboxPasswordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);

  const generated = loadGenerated();
  const fixedClinics = clinicRows(manifest);
  const fixedAppointments = appointmentRows(manifest, now);
  const timezones = new Map(
    [...fixedClinics, ...generated.clinics, ...generated.sandboxes.clinics].map(
      (c) => [c.id ?? '', c.timezone] as const,
    ),
  );
  const timezoneOf = (clinicId: string) => {
    const zone = timezones.get(clinicId);
    if (zone === undefined) throw new Error(`seed: no clinic ${clinicId} for generated rows`);
    return zone;
  };
  const bulk = options.bulk
    ? generatedRows(generated, now, timezoneOf, passwordHash, fixedAppointments)
    : {
        clinics: [],
        users: [],
        owners: [],
        pets: [],
        appointments: [],
        records: [],
        managerIds: generated.managers,
      };
  const sandbox = options.bulk
    ? sandboxRows(generated.sandboxes, now, timezoneOf, sandboxPasswordHash)
    : { clinics: [], users: [], owners: [], pets: [], appointments: [], records: [] };
  const pool = options.bulk ? sandboxPoolRows(generated.sandboxes) : [];
  const clinics = [...fixedClinics, ...bulk.clinics, ...sandbox.clinics];
  const users = [
    ...userRows(manifest, passwordHash, new Set(bulk.managerIds)),
    ...bulk.users,
    ...sandbox.users,
  ];
  const owners = [...ownerRows(manifest), ...bulk.owners, ...sandbox.owners];
  const photos = photoRows(manifest, now);
  const withPhoto = new Set(photos.map((p) => p.petId));
  const pets = [...petRows(manifest), ...bulk.pets, ...sandbox.pets].map((p) =>
    withPhoto.has(p.id ?? '') ? { ...p, photoUpdatedAt: now } : p,
  );
  const records = [...recordRows(manifest, now), ...bulk.records, ...sandbox.records];
  const appointments = [...fixedAppointments, ...bulk.appointments, ...sandbox.appointments];
  const articles = knowledgeRows(manifest);
  const empty: ConversationSeed = { conversations: [], messages: [], reads: [] };
  const threadSeeds = [
    conversationRows(manifest, now),
    options.bulk ? sandboxConversationRows(generated.sandboxes, now) : empty,
    options.bulk
      ? generatedConversationRows([...generated.conversations, ...generated.sandboxes.conversations], now)
      : empty,
  ];
  const threads: ConversationSeed = {
    conversations: threadSeeds.flatMap((t) => t.conversations),
    messages: threadSeeds.flatMap((t) => t.messages),
    reads: threadSeeds.flatMap((t) => t.reads),
  };
  const fixedNotifications = notificationRows(manifest, now, appointments, records);
  const notifications = [
    ...fixedNotifications,
    ...(options.bulk
      ? generatedNotificationRows({
          users,
          owners,
          pets,
          clinics,
          appointments,
          records,
          conversations: threads,
          existing: fixedNotifications,
          fixedUserIds: new Set(Object.values(manifest.users).map((u) => u.id)),
          now,
        })
      : []),
  ];
  const chats = options.bulk
    ? assistantChatRows(
        [...generated.assistantChats, ...generated.sandboxes.assistantChats],
        now,
        new Map(articles.map((a) => [a.id ?? '', a.title])),
        new Map(records.map((r) => [r.id ?? '', r])),
        timezoneOf,
      )
    : { conversations: [], messages: [] };
  const drugs = medicationRows();
  const chunkRows: schema.NewKnowledgeChunk[] = [];
  for (const article of articles) {
    const embedded = await embedArticle(provider, article.body);
    for (const c of embedded)
      chunkRows.push({
        articleId: article.id ?? '',
        chunkIndex: c.index,
        content: c.content,
        embedding: c.embedding,
      });
  }

  await db.transaction(async (tx) => {
    await truncateAll(tx);
    await insertInChunks(tx, schema.clinics, clinics);
    await insertInChunks(tx, schema.users, users);
    await insertInChunks(tx, schema.owners, owners);
    await insertInChunks(tx, schema.pets, pets);
    await tx.insert(schema.petPhotos).values(photos);
    await insertInChunks(tx, schema.records, records);
    await insertInChunks(tx, schema.appointments, appointments);
    await insertInChunks(tx, schema.notifications, notifications);
    await insertInChunks(tx, schema.conversations, threads.conversations);
    await insertInChunks(tx, schema.messages, threads.messages);
    await insertInChunks(tx, schema.conversationReads, threads.reads);
    await insertInChunks(tx, schema.assistantConversations, chats.conversations);
    await insertInChunks(tx, schema.assistantMessages, chats.messages);
    if (pool.length > 0) await tx.insert(schema.demoSandboxes).values(pool);
    const [{ known } = { known: 0 }] = await tx.select({ known: count() }).from(schema.medications);
    if (known !== drugs.length) {
      await tx.delete(schema.medications);
      await insertInChunks(tx, schema.medications, drugs);
    }
    await tx.insert(schema.knowledgeArticles).values(articles);
    if (chunkRows.length > 0) await tx.insert(schema.knowledgeChunks).values(chunkRows);
  });

  return {
    clinics: clinics.length,
    users: users.length,
    owners: owners.length,
    pets: pets.length,
    pet_photos: photos.length,
    records: records.length,
    appointments: appointments.length,
    notifications: notifications.length,
    knowledge_articles: articles.length,
    knowledge_chunks: chunkRows.length,
    conversations: threads.conversations.length,
    messages: threads.messages.length,
    assistant_conversations: chats.conversations.length,
    assistant_messages: chats.messages.length,
    demo_sandboxes: pool.length,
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
    const result = await runSeed(db, createProvider(config.ai, {}));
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
