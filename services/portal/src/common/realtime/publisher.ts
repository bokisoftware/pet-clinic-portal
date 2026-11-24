export type NotificationEvent = 'notification:new' | 'notification:unread-count' | 'message:new';

export interface NotificationPublisher {
  publish(userId: string, event: NotificationEvent, payload: unknown): void;
  disconnect(userId: string): void;
  disconnectDemo(sessionId: string): void;
}

export class NoopPublisher implements NotificationPublisher {
  publish(): void {}
  disconnect(): void {}
  disconnectDemo(): void {}
}
