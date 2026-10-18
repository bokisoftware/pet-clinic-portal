import bcrypt from 'bcryptjs'
import { sql } from 'drizzle-orm'
import { embedArticle } from '../../common/ai/embeddings.js'
import { createProvider } from '../../common/ai/create-provider.js'
import type { ModelProvider } from '../../common/ai/provider.js'
import { loadConfig, type Config } from '../../common/config.js'
import { createLogger } from '../../common/logger.js'
import { createDb, type Db } from '../db.js'
import * as schema from '../schema/index.js'
import { appointmentRows } from './data/appointments.js'
import { clinicRows } from './data/clinics.js'
import { knowledgeRows } from './data/knowledge.js'
import { notificationRows } from './data/notifications.js'
import { ownerRows } from './data/owners.js'
import { petRows } from './data/pets.js'
import { photoRows } from './data/photos.js'
import { recordRows } from './data/records.js'
import { userRows } from './data/users.js'
import { loadManifest } from './manifest.js'

// Seed runner (section 16): idempotent (truncate everything except the migrations table, reload),
// refuses NODE_ENV=production, reads ids and credentials only from manifest.json.

/** Tables in dependency order; truncated in reverse, inserted forward. */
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
] as const

export type SeedResult = Record<(typeof TABLES_IN_ORDER)[number], number>

export async function truncateAll(db: Db): Promise<void> {
  const list = TABLES_IN_ORDER.map((t) => `"${t}"`).join(', ')
  await db.execute(sql.raw(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`))
}

export async function runSeed(db: Db, provider: ModelProvider, now: Date = new Date()): Promise<SeedResult> {
  const manifest = loadManifest()
  const passwordHash = await bcrypt.hash(manifest.password, 10)

  const clinics = clinicRows(manifest)
  const users = userRows(manifest, passwordHash)
  const owners = ownerRows(manifest)
  const photos = photoRows(manifest, now)
  const withPhoto = new Set(photos.map((p) => p.petId))
  const pets = petRows(manifest).map((p) => (withPhoto.has(p.id ?? '') ? { ...p, photoUpdatedAt: now } : p))
  const records = recordRows(manifest, now)
  const appointments = appointmentRows(manifest, now)
  const notifications = notificationRows(manifest, now, appointments, records)
  const articles = knowledgeRows(manifest)
  const chunkRows: schema.NewKnowledgeChunk[] = []
  for (const article of articles) {
    const embedded = await embedArticle(provider, article.body)
    for (const c of embedded)
      chunkRows.push({
        articleId: article.id ?? '',
        chunkIndex: c.index,
        content: c.content,
        embedding: c.embedding,
      })
  }

  await db.transaction(async (tx) => {
    await truncateAll(tx)
    await tx.insert(schema.clinics).values(clinics)
    await tx.insert(schema.users).values(users)
    await tx.insert(schema.owners).values(owners)
    await tx.insert(schema.pets).values(pets)
    await tx.insert(schema.petPhotos).values(photos)
    await tx.insert(schema.records).values(records)
    await tx.insert(schema.appointments).values(appointments)
    await tx.insert(schema.notifications).values(notifications)
    await tx.insert(schema.knowledgeArticles).values(articles)
    if (chunkRows.length > 0) await tx.insert(schema.knowledgeChunks).values(chunkRows)
  })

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
  }
}

async function main(config: Config): Promise<void> {
  const log = createLogger(config, 'seed')
  if (config.env === 'production') {
    log.error('refusing to seed: NODE_ENV=production')
    process.exit(1)
  }
  const { db, close } = createDb(config.databaseUrl)
  try {
    const result = await runSeed(db, createProvider(config.ai))
    log.info(result, 'seed complete')
  } finally {
    await close()
  }
}

const isCli = process.argv[1] !== undefined && /seed[\\/]index\.(ts|js)$/.test(process.argv[1])
if (isCli) {
  main(loadConfig()).catch((err: unknown) => {
    process.stderr.write(`seed failed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`)
    process.exit(1)
  })
}
