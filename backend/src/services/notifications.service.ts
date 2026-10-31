import type { Logger } from '../common/logger.js'
import { ForbiddenError, NotFoundError } from '../common/errors.js'
import type { NotificationPublisher } from '../common/realtime/publisher.js'
import type { Clock } from '../common/time.js'
import type { NotificationsRepo, Page } from '../domain/repositories/notifications.repository.js'
import type { Notification, NotificationData, NotificationKind } from '../domain/schema/notifications.js'

export type NotifyInput = {
  clinicId: string
  recipientUserId: string
  kind: NotificationKind
  title: string
  body: string
  data: NotificationData
  dedupeKey?: string
}

export type ListInput = { unreadOnly?: boolean; limit?: number; cursor?: string }

export class NotificationsService {
  constructor(
    private readonly repo: NotificationsRepo,
    private readonly publisher: NotificationPublisher,
    private readonly clock: Clock,
    private readonly log: Logger,
  ) {}

  async deliver(input: NotifyInput): Promise<Notification | undefined> {
    const created = await this.repo.insertIgnoringDuplicate({
      clinicId: input.clinicId,
      recipientUserId: input.recipientUserId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      data: input.data,
      dedupeKey: input.dedupeKey ?? null,
    })
    if (!created) return undefined
    try {
      this.push(created.recipientUserId, 'notification:new', { notification: created })
      await this.pushUnreadCount(created.recipientUserId)
    } catch (err) {
      this.log.error({ err, recipientUserId: created.recipientUserId }, 'notification push failed')
    }
    return created
  }

  async notify(input: NotifyInput): Promise<Notification | undefined> {
    try {
      const created = await this.repo.insertIgnoringDuplicate({
        clinicId: input.clinicId,
        recipientUserId: input.recipientUserId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        data: input.data,
        dedupeKey: input.dedupeKey ?? null,
      })
      if (!created) return undefined
      this.push(created.recipientUserId, 'notification:new', { notification: created })
      await this.pushUnreadCount(created.recipientUserId)
      return created
    } catch (err) {
      this.log.error(
        { err, kind: input.kind, recipientUserId: input.recipientUserId, data: input.data },
        'notify failed',
      )
      return undefined
    }
  }

  async list(userId: string, input: ListInput): Promise<Page> {
    const opts: { unreadOnly?: boolean; limit: number; cursor?: string } = {
      limit: Math.min(Math.max(input.limit ?? 20, 1), 100),
    }
    if (input.unreadOnly !== undefined) opts.unreadOnly = input.unreadOnly
    if (input.cursor !== undefined) opts.cursor = input.cursor
    return this.repo.list(userId, opts)
  }

  async unreadCount(userId: string): Promise<number> {
    return this.repo.unreadCount(userId)
  }

  async markRead(userId: string, id: string): Promise<Notification> {
    const existing = await this.repo.findById(userId, id)
    if (!existing) {
      throw new ForbiddenError('Not your notification')
    }
    const updated = await this.repo.markRead(userId, id, this.clock.now())
    if (!updated) throw new NotFoundError('Notification not found')
    await this.pushUnreadCount(userId)
    return updated
  }

  async markAllRead(userId: string): Promise<{ marked: number }> {
    const marked = await this.repo.markAllRead(userId, this.clock.now())
    await this.pushUnreadCount(userId)
    return { marked }
  }

  endSessions(userIds: string[]): void {
    for (const userId of userIds) this.publisher.disconnect(userId)
  }

  private async pushUnreadCount(userId: string): Promise<void> {
    const count = await this.repo.unreadCount(userId)
    this.push(userId, 'notification:unread-count', { count })
  }

  private push(
    userId: string,
    event: 'notification:new' | 'notification:unread-count',
    payload: unknown,
  ): void {
    try {
      this.publisher.publish(userId, event, payload)
    } catch (err) {
      this.log.warn({ err, userId, event }, 'realtime push failed')
    }
  }
}
