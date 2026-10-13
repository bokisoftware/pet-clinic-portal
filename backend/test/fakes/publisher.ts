import type { NotificationEvent, NotificationPublisher } from '../../src/common/realtime/publisher.js'

/** Records every publish so tests can assert recipient, event and payload. */
export class FakePublisher implements NotificationPublisher {
  calls: { userId: string; event: NotificationEvent; payload: unknown }[] = []

  publish(userId: string, event: NotificationEvent, payload: unknown): void {
    this.calls.push({ userId, event, payload })
  }

  of(event: NotificationEvent) {
    return this.calls.filter((c) => c.event === event)
  }
}
