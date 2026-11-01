import { and, count, eq, gt, sql } from 'drizzle-orm'
import type { Db } from '../db.js'
import { aiUsage } from '../schema/ai-usage.js'
import { clinics } from '../schema/clinics.js'
import {
  demoIpUsage,
  demoSandboxes,
  demoSessions,
  type DemoSandbox,
  type DemoSession,
  type TutorialProgress,
} from '../schema/demo.js'

export type LeasedSandbox = { session: DemoSession; sandbox: DemoSandbox }
export type DemoSessionView = {
  session: DemoSession
  sandbox: DemoSandbox
  clinicName: string
  clinicSlug: string
}
export type DailySpend = { calls: number; costUsd: number }

export interface DemoRepo {
  lease(ipGroup: string, now: Date, leaseMs: number): Promise<LeasedSandbox | null>
  find(sessionId: string): Promise<DemoSessionView | undefined>
  touch(sessionId: string, now: Date, leaseMs: number): Promise<boolean>
  sessionsSince(ipGroup: string, since: Date): Promise<number>
  poolSize(): Promise<number>
  setTutorial(sessionId: string, progress: TutorialProgress): Promise<void>
  addAiCall(sessionId: string, ipGroup: string, day: string): Promise<void>
  ipCalls(ipGroup: string, day: string): Promise<number>
  dailySpend(day: string): Promise<DailySpend>
}

export class DemoRepository implements DemoRepo {
  constructor(private readonly db: Db) {}

  async lease(ipGroup: string, now: Date, leaseMs: number): Promise<LeasedSandbox | null> {
    const until = new Date(now.getTime() + leaseMs)
    return this.db.transaction(async (tx) => {
      const picked = await tx.execute<{ clinic_id: string }>(sql`
        select clinic_id from demo_sandboxes
        where leased_until is null or leased_until < ${now}
        order by last_leased_at asc nulls first, clinic_id
        limit 1
        for update skip locked`)
      const clinicId = picked.rows[0]?.clinic_id
      if (clinicId === undefined) return null
      const [session] = await tx
        .insert(demoSessions)
        .values({ clinicId, ipGroup, createdAt: now, expiresAt: until })
        .returning()
      if (!session) return null
      const [sandbox] = await tx
        .update(demoSandboxes)
        .set({ sessionId: session.id, leasedUntil: until, lastLeasedAt: now })
        .where(eq(demoSandboxes.clinicId, clinicId))
        .returning()
      return sandbox ? { session, sandbox } : null
    })
  }

  async find(sessionId: string): Promise<DemoSessionView | undefined> {
    const [row] = await this.db
      .select({
        session: demoSessions,
        sandbox: demoSandboxes,
        clinicName: clinics.name,
        clinicSlug: clinics.slug,
      })
      .from(demoSessions)
      .innerJoin(demoSandboxes, eq(demoSandboxes.clinicId, demoSessions.clinicId))
      .innerJoin(clinics, eq(clinics.id, demoSessions.clinicId))
      .where(eq(demoSessions.id, sessionId))
    return row
  }

  async touch(sessionId: string, now: Date, leaseMs: number): Promise<boolean> {
    const until = new Date(now.getTime() + leaseMs)
    return this.db.transaction(async (tx) => {
      const sandboxes = await tx
        .update(demoSandboxes)
        .set({ leasedUntil: until })
        .where(and(eq(demoSandboxes.sessionId, sessionId), gt(demoSandboxes.leasedUntil, now)))
        .returning({ clinicId: demoSandboxes.clinicId })
      if (sandboxes.length === 0) return false
      await tx.update(demoSessions).set({ expiresAt: until }).where(eq(demoSessions.id, sessionId))
      return true
    })
  }

  async sessionsSince(ipGroup: string, since: Date): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(demoSessions)
      .where(and(eq(demoSessions.ipGroup, ipGroup), gt(demoSessions.createdAt, since)))
    return row?.total ?? 0
  }

  async poolSize(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(demoSandboxes)
    return row?.total ?? 0
  }

  async setTutorial(sessionId: string, progress: TutorialProgress): Promise<void> {
    await this.db.update(demoSessions).set({ tutorial: progress }).where(eq(demoSessions.id, sessionId))
  }

  async addAiCall(sessionId: string, ipGroup: string, day: string): Promise<void> {
    await this.db
      .update(demoSessions)
      .set({ aiCalls: sql`${demoSessions.aiCalls} + 1` })
      .where(eq(demoSessions.id, sessionId))
    await this.db
      .insert(demoIpUsage)
      .values({ day, ipGroup, aiCalls: 1 })
      .onConflictDoUpdate({
        target: [demoIpUsage.day, demoIpUsage.ipGroup],
        set: { aiCalls: sql`${demoIpUsage.aiCalls} + 1` },
      })
  }

  async ipCalls(ipGroup: string, day: string): Promise<number> {
    const [row] = await this.db
      .select({ calls: demoIpUsage.aiCalls })
      .from(demoIpUsage)
      .where(and(eq(demoIpUsage.day, day), eq(demoIpUsage.ipGroup, ipGroup)))
    return row?.calls ?? 0
  }

  async dailySpend(day: string): Promise<DailySpend> {
    const [row] = await this.db
      .select({
        calls: sql<number>`coalesce(sum(${aiUsage.calls}), 0)::int`,
        costUsd: sql<number>`coalesce(sum(${aiUsage.costUsd}), 0)::float8`,
      })
      .from(aiUsage)
      .where(and(eq(aiUsage.day, day), sql`${aiUsage.provider} <> 'fake'`))
    return { calls: Number(row?.calls ?? 0), costUsd: Number(row?.costUsd ?? 0) }
  }
}
