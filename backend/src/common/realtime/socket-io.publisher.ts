import type { Server } from 'socket.io'
import type { NotificationEvent, NotificationPublisher } from './publisher.js'

/** Emits to the recipient's room `user:{userId}` (section 12.2). */
export class SocketIoPublisher implements NotificationPublisher {
  constructor(private readonly io: Server) {}

  publish(userId: string, event: NotificationEvent, payload: unknown): void {
    this.io.to(`user:${userId}`).emit(event, payload)
  }
}
