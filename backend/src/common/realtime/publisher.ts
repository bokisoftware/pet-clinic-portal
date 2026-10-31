export type NotificationEvent = 'notification:new' | 'notification:unread-count'

export interface NotificationPublisher {
  publish(userId: string, event: NotificationEvent, payload: unknown): void
  disconnect(userId: string): void
}

export class NoopPublisher implements NotificationPublisher {
  publish(): void {}
  disconnect(): void {}
}
