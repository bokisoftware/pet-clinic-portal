import type { NotificationEvent, NotificationPublisher } from '../../src/common/realtime/publisher.js';

export class FakePublisher implements NotificationPublisher {
  calls: { userId: string; event: NotificationEvent; payload: unknown }[] = [];

  publish(userId: string, event: NotificationEvent, payload: unknown): void {
    this.calls.push({ userId, event, payload });
  }

  disconnected: string[] = [];

  disconnect(userId: string): void {
    this.disconnected.push(userId);
  }

  endedDemos: string[] = [];

  disconnectDemo(sessionId: string): void {
    this.endedDemos.push(sessionId);
  }

  of(event: NotificationEvent) {
    return this.calls.filter((c) => c.event === event);
  }
}
