import type { Clock } from '../time.js';

export const ACTIVE_USER_TTL_MS = 15_000;

export type SessionLookup = (userId: string) => Promise<number | null>;

export class ActiveUsers {
  private readonly known = new Map<string, { tokenVersion: number | null; checkedAt: number }>();

  constructor(
    private readonly lookup: SessionLookup,
    private readonly clock: Clock,
    private readonly ttlMs = ACTIVE_USER_TTL_MS,
  ) {}

  async isActive(userId: string, tokenVersion = 0): Promise<boolean> {
    const now = this.clock.now().getTime();
    const cached = this.known.get(userId);
    let current: number | null;
    if (cached && now - cached.checkedAt < this.ttlMs) current = cached.tokenVersion;
    else {
      current = await this.lookup(userId);
      this.known.set(userId, { tokenVersion: current, checkedAt: now });
    }
    return current !== null && current === tokenVersion;
  }

  forget(userId: string): void {
    this.known.delete(userId);
  }

  clear(): void {
    this.known.clear();
  }
}
