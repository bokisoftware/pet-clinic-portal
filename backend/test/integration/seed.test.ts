import { and, count, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as schema from '../../src/domain/schema/index.js'
import { FakeProvider } from '../../src/common/ai/providers/fake.provider.js'
import { runSeed } from '../../src/domain/seed/index.js'
import { loadManifest } from '../../src/domain/seed/manifest.js'
import { buildTestApp } from '../helpers/app.js'

describe('seed runner', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })

  it('loads every manifest row and is idempotent', async () => {
    const m = loadManifest()
    const first = await runSeed(app.deps.db, new FakeProvider())
    const second = await runSeed(app.deps.db, new FakeProvider())
    expect(second).toEqual(first)
    expect(first.clinics).toBe(Object.keys(m.clinics).length)
    expect(first.users).toBe(Object.keys(m.users).length)
    expect(first.owners).toBe(Object.keys(m.owners).length)
    expect(first.pets).toBe(Object.keys(m.pets).length)
    expect(first.records).toBe(Object.keys(m.records).length)
    expect(first.appointments).toBe(Object.keys(m.appointments).length)
    expect(first.notifications).toBe(Object.keys(m.notifications).length)
    expect(first.knowledge_articles).toBe(Object.keys(m.knowledgeArticles).length)
    expect(first.knowledge_chunks).toBeGreaterThanOrEqual(first.knowledge_articles)

    const [users] = await app.deps.db.select({ n: count() }).from(schema.users)
    expect(users?.n).toBe(first.users)
  })

  it('creates two separate accounts for the same email at two clinics (rows 7 and 9 of 16.3)', async () => {
    await runSeed(app.deps.db, new FakeProvider())
    const m = loadManifest()
    const north = m.users['samRiversNorth']
    const south = m.users['samRiversSouth']
    expect(north?.email).toBe(south?.email)
    const rows = await app.deps.db.select().from(schema.users).where(eq(schema.users.email, north!.email))
    expect(rows).toHaveLength(2)
    expect(new Set(rows.map((r) => r.clinicId)).size).toBe(2)
  })

  it('seeds the unread counts of section 16.3', async () => {
    await runSeed(app.deps.db, new FakeProvider())
    const m = loadManifest()
    for (const [key, u] of Object.entries(m.users)) {
      const [row] = await app.deps.db
        .select({ n: count() })
        .from(schema.notifications)
        .where(and(eq(schema.notifications.recipientUserId, u.id), isNull(schema.notifications.readAt)))
      expect(row?.n, key).toBe(u.expectedUnread)
    }
  })

  it('gives every pet the clinic of its owner', async () => {
    await runSeed(app.deps.db, new FakeProvider())
    const rows = await app.deps.db
      .select({ petClinic: schema.pets.clinicId, ownerClinic: schema.owners.clinicId })
      .from(schema.pets)
      .innerJoin(schema.owners, eq(schema.owners.id, schema.pets.ownerId))
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(r.petClinic).toBe(r.ownerClinic)
  })
})
