export type NotificationEvent = 'notification:new' | 'notification:unread-count' | 'message:new';

export interface NotificationPublisher {
  publish(userId: string, event: NotificationEvent, payload: unknown): void;
  disconnect(userId: string): void;
}

export class NoopPublisher implements NotificationPublisher {
  publish(): void {}
  disconnect(): void {}
}
