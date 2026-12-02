import { and, count, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import { DAY_MS } from '../../common/time.js';
import type { Db } from '../../db/connection.js';
import { aiUsage } from '../../db/schema/ai-usage.js';
import { clinics } from '../../db/schema/clinics.js';
import {
  demoIpUsage,
  demoSandboxes,
  demoSessions,
  type DemoSandbox,
  type DemoSession,
  type TutorialProgress,
} from '../../db/schema/demo.js';

const IMPORT_LOOKBACK_DAYS = 30;

export type LeasedSandbox = { session: DemoSession; sandbox: DemoSandbox };
export type DemoSessionView = {
  session: DemoSession;
  sandbox: DemoSandbox;
  clinicName: string;
  clinicSlug: string;
};
export type DailySpend = { calls: number; costUsd: number };
export type SandboxActivity = {
  bookedPetId: string | null;
  confirmed: boolean;
  completed: boolean;
  imported: boolean;
  ownerWrote: boolean;
  vetReplied: boolean;
};

export interface DemoRepo {
  lease(ipGroup: string, now: Date, leaseMs: number, holdMs: number): Promise<LeasedSandbox | null>;
  find(sessionId: string): Promise<DemoSessionView | undefined>;
  touch(sessionId: string, now: Date, leaseMs: number, holdMs: number): Promise<boolean>;
  release(sessionId: string, now: Date, holdMs: number): Promise<boolean>;
  isSandbox(clinicId: string): Promise<boolean>;
  used(now: Date): Promise<string[]>;
  markRebuilt(clinicId: string): Promise<void>;
  sessionsSince(ipGroup: string, since: Date): Promise<number>;
  poolSize(): Promise<number>;
  setTutorial(sessionId: string, progress: TutorialProgress): Promise<void>;
  addActivity(sessionId: string, key: string): Promise<void>;
  addAiCall(sessionId: string, ipGroup: string, day: string): Promise<void>;
  ipCalls(ipGroup: string, day: string): Promise<number>;
  dailySpend(day: string): Promise<DailySpend>;
  activity(clinicId: string, ownerUserId: string, since: Date): Promise<SandboxActivity>;
}

export class DemoRepository implements DemoRepo {
  constructor(
    private readonly db: Db,
    private readonly sandboxes: number,
  ) {}

  async lease(ipGroup: string, now: Date, leaseMs: number, holdMs: number): Promise<LeasedSandbox | null> {
    const until = new Date(now.getTime() + leaseMs);
    return this.db.transaction(async (tx) => {
      const picked = await tx.execute<{ clinic_id: string }>(sql`
        select clinic_id from demo_sandboxes
        where (leased_until is null or leased_until < ${now}) and not dirty
          and clinic_id in (select clinic_id from demo_sandboxes order by clinic_id limit ${this.sandboxes})
        order by last_leased_at asc nulls first, clinic_id
        limit 1
        for update skip locked`);
      const clinicId = picked.rows[0]?.clinic_id;
      if (clinicId === undefined) return null;
      const [session] = await tx
        .insert(demoSessions)
        .values({ clinicId, ipGroup, createdAt: now, expiresAt: until })
        .returning();
      if (!session) return null;
      const [sandbox] = await tx
        .update(demoSandboxes)
        .set({
          sessionId: session.id,
          leasedUntil: new Date(until.getTime() + holdMs),
          lastLeasedAt: now,
          dirty: true,
        })
        .where(eq(demoSandboxes.clinicId, clinicId))
        .returning();
      return sandbox ? { session, sandbox } : null;
    });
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
      .where(eq(demoSessions.id, sessionId));
    return row;
  }

  async release(sessionId: string, now: Date, holdMs: number): Promise<boolean> {
    return this.endOrExtend(sessionId, now, now, holdMs);
  }

  async touch(sessionId: string, now: Date, leaseMs: number, holdMs: number): Promise<boolean> {
    return this.endOrExtend(sessionId, now, new Date(now.getTime() + leaseMs), holdMs);
  }

  private async endOrExtend(sessionId: string, now: Date, until: Date, holdMs: number): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const sessions = await tx
        .update(demoSessions)
        .set({ expiresAt: until })
        .where(
          and(
            eq(demoSessions.id, sessionId),
            gt(demoSessions.expiresAt, now),
            sql`exists (select 1 from ${demoSandboxes} where ${demoSandboxes.sessionId} = ${sessionId})`,
          ),
        )
        .returning({ id: demoSessions.id });
      if (sessions.length === 0) return false;
      await tx
        .update(demoSandboxes)
        .set({ leasedUntil: new Date(until.getTime() + holdMs) })
        .where(eq(demoSandboxes.sessionId, sessionId));
      return true;
    });
  }

  async used(now: Date): Promise<string[]> {
    const rows = await this.db
      .select({ clinicId: demoSandboxes.clinicId })
      .from(demoSandboxes)
      .where(
        and(
          eq(demoSandboxes.dirty, true),
          or(isNull(demoSandboxes.leasedUntil), lt(demoSandboxes.leasedUntil, now)),
        ),
      );
    return rows.map((row) => row.clinicId);
  }

  async markRebuilt(clinicId: string): Promise<void> {
    await this.db
      .update(demoSandboxes)
      .set({ dirty: false, sessionId: null, leasedUntil: null })
      .where(eq(demoSandboxes.clinicId, clinicId));
  }

  async isSandbox(clinicId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ clinicId: demoSandboxes.clinicId })
      .from(demoSandboxes)
      .where(eq(demoSandboxes.clinicId, clinicId));
    return row !== undefined;
  }

  async sessionsSince(ipGroup: string, since: Date): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(demoSessions)
      .where(and(eq(demoSessions.ipGroup, ipGroup), gt(demoSessions.createdAt, since)));
    return row?.total ?? 0;
  }

  async poolSize(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(demoSandboxes);
    return Math.min(row?.total ?? 0, this.sandboxes);
  }

  async setTutorial(sessionId: string, progress: TutorialProgress): Promise<void> {
    await this.db.update(demoSessions).set({ tutorial: progress }).where(eq(demoSessions.id, sessionId));
  }

  async addActivity(sessionId: string, key: string): Promise<void> {
    await this.db
      .update(demoSessions)
      .set({ activity: sql`${demoSessions.activity} || jsonb_build_object(${key}::text, true)` })
      .where(eq(demoSessions.id, sessionId));
  }

  async addAiCall(sessionId: string, ipGroup: string, day: string): Promise<void> {
    await this.db
      .update(demoSessions)
      .set({ aiCalls: sql`${demoSessions.aiCalls} + 1` })
      .where(eq(demoSessions.id, sessionId));
    await this.db
      .insert(demoIpUsage)
      .values({ day, ipGroup, aiCalls: 1 })
      .onConflictDoUpdate({
        target: [demoIpUsage.day, demoIpUsage.ipGroup],
        set: { aiCalls: sql`${demoIpUsage.aiCalls} + 1` },
      });
  }

  async ipCalls(ipGroup: string, day: string): Promise<number> {
    const [row] = await this.db
      .select({ calls: demoIpUsage.aiCalls })
      .from(demoIpUsage)
      .where(and(eq(demoIpUsage.day, day), eq(demoIpUsage.ipGroup, ipGroup)));
    return row?.calls ?? 0;
  }

  async dailySpend(day: string): Promise<DailySpend> {
    const [row] = await this.db
      .select({
        calls: sql<number>`coalesce(sum(${aiUsage.calls}), 0)::int`,
        costUsd: sql<number>`coalesce(sum(${aiUsage.costUsd}), 0)::float8`,
      })
      .from(aiUsage)
      .where(and(eq(aiUsage.day, day), sql`${aiUsage.provider} <> 'fake'`));
    return { calls: Number(row?.calls ?? 0), costUsd: Number(row?.costUsd ?? 0) };
  }

  async activity(clinicId: string, ownerUserId: string, since: Date): Promise<SandboxActivity> {
    const importedBefore = new Date(since.getTime() - IMPORT_LOOKBACK_DAYS * DAY_MS);
    const result = await this.db.execute<{
      booked_pet_id: string | null;
      confirmed: boolean;
      completed: boolean;
      imported: boolean;
      owner_wrote: boolean;
      vet_replied: boolean;
    }>(sql`
      with booked as (
        select a.pet_id, a.status from appointments a
        join pets p on p.id = a.pet_id
        join owners o on o.id = p.owner_id
        where a.clinic_id = ${clinicId} and o.user_id = ${ownerUserId} and a.created_at >= ${since}
      )
      select
        (select pet_id from booked limit 1) as booked_pet_id,
        exists (select 1 from booked where status in ('confirmed', 'completed')) as confirmed,
        exists (select 1 from booked where status = 'completed') as completed,
        exists (
          select 1 from records r
          where r.clinic_id = ${clinicId} and r.created_at >= ${since} and r.occurred_at < ${importedBefore}
        ) as imported,
        exists (
          select 1 from messages m
          where m.clinic_id = ${clinicId} and m.author_user_id = ${ownerUserId} and m.created_at >= ${since}
        ) as owner_wrote,
        exists (
          select 1 from messages m join users u on u.id = m.author_user_id
          where m.clinic_id = ${clinicId} and u.role = 'vet' and m.created_at >= ${since}
        ) as vet_replied`);
    const row = result.rows[0];
    return {
      bookedPetId: row?.booked_pet_id ?? null,
      confirmed: row?.confirmed === true,
      completed: row?.completed === true,
      imported: row?.imported === true,
      ownerWrote: row?.owner_wrote === true,
      vetReplied: row?.vet_replied === true,
    };
  }
}
