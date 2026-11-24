import type { Server } from 'socket.io';
import type { NotificationEvent, NotificationPublisher } from './publisher.js';
import { demoRoom } from './socket.plugin.js';

export class SocketIoPublisher implements NotificationPublisher {
  constructor(private readonly io: Server) {}

  publish(userId: string, event: NotificationEvent, payload: unknown): void {
    this.io.to(`user:${userId}`).emit(event, payload);
  }

  disconnect(userId: string): void {
    this.io.in(`user:${userId}`).disconnectSockets(true);
  }

  disconnectDemo(sessionId: string): void {
    this.io.in(demoRoom(sessionId)).disconnectSockets(true);
  }
}
