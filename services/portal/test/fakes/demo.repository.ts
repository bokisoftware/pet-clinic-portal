import type {
  DailySpend,
  DemoRepo,
  DemoSessionView,
  LeasedSandbox,
  SandboxActivity,
} from '../../src/domain/repositories/demo.repository.js';
import type { DemoSandbox, DemoSession, TutorialProgress } from '../../src/domain/schema/demo.js';

export class FakeDemoRepository implements DemoRepo {
  sandboxes: DemoSandbox[] = [];
  sessions: DemoSession[] = [];
  ipUsage = new Map<string, number>();
  spend: DailySpend = { calls: 0, costUsd: 0 };
  sandboxActivity: SandboxActivity = {
    bookedPetId: null,
    confirmed: false,
    completed: false,
    imported: false,
    ownerWrote: false,
    vetReplied: false,
  };
  private counter = 0;

  addSandbox(clinicId: string, vetUserId: string, ownerUserId: string): void {
    this.sandboxes.push({
      clinicId,
      vetUserId,
      ownerUserId,
      sessionId: null,
      leasedUntil: null,
      lastLeasedAt: null,
    });
  }

  async lease(ipGroup: string, now: Date, leaseMs: number): Promise<LeasedSandbox | null> {
    const free = this.sandboxes
      .filter((s) => s.leasedUntil === null || s.leasedUntil < now)
      .sort((a, b) => (a.lastLeasedAt?.getTime() ?? 0) - (b.lastLeasedAt?.getTime() ?? 0))[0];
    if (!free) return null;
    this.counter += 1;
    const until = new Date(now.getTime() + leaseMs);
    const session: DemoSession = {
      id: `00000000-0000-4000-8000-${String(this.counter).padStart(12, '0')}`,
      clinicId: free.clinicId,
      ipGroup,
      createdAt: now,
      expiresAt: until,
      aiCalls: 0,
      tutorial: {},
    };
    this.sessions.push(session);
    Object.assign(free, { sessionId: session.id, leasedUntil: until, lastLeasedAt: now });
    return { session, sandbox: free };
  }

  async find(sessionId: string): Promise<DemoSessionView | undefined> {
    const session = this.sessions.find((s) => s.id === sessionId);
    const sandbox = this.sandboxes.find((s) => s.clinicId === session?.clinicId);
    if (!session || !sandbox) return undefined;
    return { session, sandbox, clinicName: 'Sandbox', clinicSlug: 'demo-01' };
  }

  async touch(sessionId: string, now: Date, leaseMs: number): Promise<boolean> {
    const sandbox = this.sandboxes.find((s) => s.sessionId === sessionId);
    const session = this.sessions.find((s) => s.id === sessionId);
    if (!sandbox || !session || sandbox.leasedUntil === null || sandbox.leasedUntil <= now) return false;
    sandbox.leasedUntil = new Date(now.getTime() + leaseMs);
    session.expiresAt = sandbox.leasedUntil;
    return true;
  }

  async release(sessionId: string, now: Date): Promise<boolean> {
    const sandbox = this.sandboxes.find((s) => s.sessionId === sessionId);
    const session = this.sessions.find((s) => s.id === sessionId);
    if (!sandbox || !session || sandbox.leasedUntil === null || sandbox.leasedUntil <= now) return false;
    sandbox.leasedUntil = now;
    session.expiresAt = now;
    return true;
  }

  async sessionsSince(ipGroup: string, since: Date): Promise<number> {
    return this.sessions.filter((s) => s.ipGroup === ipGroup && s.createdAt > since).length;
  }

  async poolSize(): Promise<number> {
    return this.sandboxes.length;
  }

  async setTutorial(sessionId: string, progress: TutorialProgress): Promise<void> {
    const session = this.sessions.find((s) => s.id === sessionId);
    if (session) session.tutorial = progress;
  }

  async addAiCall(sessionId: string, ipGroup: string, day: string): Promise<void> {
    const session = this.sessions.find((s) => s.id === sessionId);
    if (session) session.aiCalls += 1;
    this.ipUsage.set(`${day}|${ipGroup}`, (this.ipUsage.get(`${day}|${ipGroup}`) ?? 0) + 1);
  }

  async ipCalls(ipGroup: string, day: string): Promise<number> {
    return this.ipUsage.get(`${day}|${ipGroup}`) ?? 0;
  }

  async dailySpend(): Promise<DailySpend> {
    return this.spend;
  }

  async activity(): Promise<SandboxActivity> {
    return this.sandboxActivity;
  }
}
