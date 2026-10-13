import type { Clock } from '../../src/common/time.js'

/** A clock that only moves when a test tells it to. */
export class FakeClock implements Clock {
  constructor(private current: Date = new Date('2026-06-15T10:00:00.000Z')) {}

  now(): Date {
    return new Date(this.current.getTime())
  }

  set(date: Date): void {
    this.current = new Date(date.getTime())
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms)
  }
}
