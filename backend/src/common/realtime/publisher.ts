// Section 12.3. The server pushes; clients never emit. Push is best-effort and never fails a request.

export type NotificationEvent = 'notification:new' | 'notification:unread-count'

export interface NotificationPublisher {
  publish(userId: string, event: NotificationEvent, payload: unknown): void
}

/** Used by the jobs CLI and unit tests: delivery happens on the recipient's next fetch. */
export class NoopPublisher implements NotificationPublisher {
  publish(): void {
    // intentionally empty
  }
}
