import type { Clock } from './time.js'

const MAX_TRACKED_KEYS = 10_000

export class SlidingWindowCounter {
  private readonly events = new Map<string, number[]>()

  constructor(
    private readonly windowMs: number,
    private readonly clock: Clock,
    private readonly maxTrackedKeys = MAX_TRACKED_KEYS,
  ) {}

  count(key: string): number {
    const since = this.windowStart()
    if (this.events.size > this.maxTrackedKeys) this.dropExpired(since)
    const recent = this.recent(key, since)
    if (recent.length === 0) this.events.delete(key)
    else this.events.set(key, recent)
    return recent.length
  }

  add(key: string): void {
    this.events.set(key, [...this.recent(key, this.windowStart()), this.clock.now().getTime()])
  }

  reset(key: string): void {
    this.events.delete(key)
  }

  private windowStart(): number {
    return this.clock.now().getTime() - this.windowMs
  }

  private recent(key: string, since: number): number[] {
    return (this.events.get(key) ?? []).filter((at) => at > since)
  }

  private dropExpired(since: number): void {
    for (const [key, times] of this.events) if (times.every((at) => at <= since)) this.events.delete(key)
  }
}
