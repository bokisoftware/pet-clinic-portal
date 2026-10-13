import { and, count, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../src/domain/schema/index.js'
import { runJob } from '../../src/jobs/scheduler.js'
import { buildTestApp, testConfig } from '../helpers/app.js'
import { manifest, seedAll, seedUser } from '../helpers/seed.js'

describe('jobs (integration)', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await seedAll(app.deps.db)
  })

  const deps = () => ({
    records: app.deps.repos.records,
    appointments: app.deps.repos.appointments,
    notifications: app.deps.services.notifications,
    clock: app.deps.clock,
  })
  const rowsOfKind = async (kind: 'vaccination.due' | 'appointment.reminder') => {
    const [row] = await app.deps.db
      .select({ n: count() })
      .from(schema.notifications)
      .where(eq(schema.notifications.kind, kind))
    return row?.n ?? 0
  }

  it('vaccination-reminders run twice on a fresh seed creates exactly one notification (Luna, no seeded row)', async () => {
    const before = await rowsOfKind('vaccination.due') // Max and Rocky are seeded with dedupe keys
    const first = await runJob('vaccination-reminders', deps(), testConfig())
    expect(first.created).toBe(1)
    expect(first.candidates).toBe(3) // Max, Luna, Rocky are all due within 10 days
    const second = await runJob('vaccination-reminders', deps(), testConfig())
    expect(second).toEqual({ created: 0, candidates: 3 })
    expect(await rowsOfKind('vaccination.due')).toBe(before + 1)
    const [luna] = await app.deps.db
      .select()
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.recipientUserId, seedUser('samRiversNorth').id),
          eq(schema.notifications.kind, 'vaccination.due'),
        ),
      )
    expect(luna?.dedupeKey).toBe(`vaccination.due:${manifest().records['lunaRabies']}`)
    expect(luna?.title).toMatch(/^Luna: Rabies due on /)
  })

  it('appointment-reminders run twice: one row per confirmed appointment in the window that has none yet, then none', async () => {
    const now = app.deps.clock.now()
    const windowEnd = new Date(now.getTime() + testConfig().appointmentReminderHours * 3_600_000)
    const candidates = (await app.deps.db.select().from(schema.appointments)).filter(
      (a) => a.status === 'confirmed' && a.startsAt >= now && a.startsAt < windowEnd,
    )
    const before = await rowsOfKind('appointment.reminder') // the seed holds one read reminder (Luna) with the job's dedupe key
    const first = await runJob('appointment-reminders', deps(), testConfig())
    expect(first.candidates).toBe(candidates.length)
    expect(first.created).toBeLessThanOrEqual(first.candidates)
    expect(await rowsOfKind('appointment.reminder')).toBe(before + first.created)
    const second = await runJob('appointment-reminders', deps(), testConfig())
    expect(second).toEqual({ created: 0, candidates: candidates.length })
    expect(await rowsOfKind('appointment.reminder')).toBe(before + first.created)
  })
})
