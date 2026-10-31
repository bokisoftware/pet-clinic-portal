import type { Clock } from './time.js'

export const ACTIVE_USER_TTL_MS = 15_000

export class ActiveUsers {
  private readonly known = new Map<string, { active: boolean; checkedAt: number }>()

  constructor(
    private readonly lookup: (userId: string) => Promise<boolean>,
    private readonly clock: Clock,
    private readonly ttlMs = ACTIVE_USER_TTL_MS,
  ) {}

  async isActive(userId: string): Promise<boolean> {
    const now = this.clock.now().getTime()
    const cached = this.known.get(userId)
    if (cached && now - cached.checkedAt < this.ttlMs) return cached.active
    const active = await this.lookup(userId)
    this.known.set(userId, { active, checkedAt: now })
    return active
  }
}
