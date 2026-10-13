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

// Section 12.5. The only service other services may depend on.
export class NotificationsService {
  constructor(
    private readonly repo: NotificationsRepo,
    private readonly publisher: NotificationPublisher,
    private readonly clock: Clock,
    private readonly log: Logger,
  ) {}

  /**
   * Persists first, pushes second. A duplicate dedupe key is a silent no-op. Any failure is logged with the
   * originating ids and swallowed: a notification never fails the request that caused it.
   */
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

  /** The caller's own inbox, newest first, with keyset pagination. */
  async list(userId: string, input: ListInput): Promise<Page> {
    const opts: { unreadOnly?: boolean; limit: number; cursor?: string } = {
      limit: Math.min(Math.max(input.limit ?? 20, 1), 100),
    }
    if (input.unreadOnly !== undefined) opts.unreadOnly = input.unreadOnly
    if (input.cursor !== undefined) opts.cursor = input.cursor
    return this.repo.list(userId, opts)
  }

  /** The caller's own unread count. */
  async unreadCount(userId: string): Promise<number> {
    return this.repo.unreadCount(userId)
  }

  /** Marks one notification read; ForbiddenError when it belongs to someone else; then pushes the unread count. */
  async markRead(userId: string, id: string): Promise<Notification> {
    const existing = await this.repo.findById(userId, id)
    if (!existing) {
      // Do not reveal whether the id exists for another user: 403 for a foreign id, 404 for an unknown one is
      // indistinguishable here, so the inbox owner check yields ForbiddenError (section 12.5).
      throw new ForbiddenError('Not your notification')
    }
    const updated = await this.repo.markRead(userId, id, this.clock.now())
    if (!updated) throw new NotFoundError('Notification not found')
    await this.pushUnreadCount(userId)
    return updated
  }

  /** Marks every unread notification of the caller read; then pushes the unread count. */
  async markAllRead(userId: string): Promise<{ marked: number }> {
    const marked = await this.repo.markAllRead(userId, this.clock.now())
    await this.pushUnreadCount(userId)
    return { marked }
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
