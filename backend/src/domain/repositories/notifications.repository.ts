import { and, count, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { Db } from '../db.js'
import { notifications, type NewNotification, type Notification } from '../schema/notifications.js'

// The inbox is scoped by recipient (stricter than clinic): every read and write takes the user id first.

export type ListOptions = { unreadOnly?: boolean; limit: number; cursor?: string }
export type Page = { items: Notification[]; nextCursor: string | null }

export interface NotificationsRepo {
  /** Inserts; returns undefined when the dedupe key already exists (silent no-op, section 7). */
  insertIgnoringDuplicate(row: NewNotification): Promise<Notification | undefined>
  list(recipientUserId: string, opts: ListOptions): Promise<Page>
  unreadCount(recipientUserId: string): Promise<number>
  findById(recipientUserId: string, id: string): Promise<Notification | undefined>
  markRead(recipientUserId: string, id: string, at: Date): Promise<Notification | undefined>
  markAllRead(recipientUserId: string, at: Date): Promise<number>
}

/** Cursor = `${createdAt ISO}|${id}`; keyset pagination over (created_at desc, id desc). */
export function encodeCursor(n: Notification): string {
  return `${n.createdAt.toISOString()}|${n.id}`
}

export function decodeCursor(cursor: string): { createdAt: Date; id: string } | undefined {
  const [iso, id] = cursor.split('|')
  if (!iso || !id) return undefined
  const createdAt = new Date(iso)
  return Number.isNaN(createdAt.getTime()) ? undefined : { createdAt, id }
}

export class NotificationsRepository implements NotificationsRepo {
  constructor(private readonly db: Db) {}

  async insertIgnoringDuplicate(row: NewNotification): Promise<Notification | undefined> {
    const [created] = await this.db
      .insert(notifications)
      .values(row)
      .onConflictDoNothing({ target: notifications.dedupeKey })
      .returning()
    return created
  }

  async list(recipientUserId: string, opts: ListOptions): Promise<Page> {
    const after = opts.cursor ? decodeCursor(opts.cursor) : undefined
    const rows = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientUserId, recipientUserId),
          opts.unreadOnly ? isNull(notifications.readAt) : undefined,
          after
            ? or(
                lt(notifications.createdAt, after.createdAt),
                and(eq(notifications.createdAt, after.createdAt), lt(notifications.id, after.id)),
              )
            : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(opts.limit + 1)
    const items = rows.slice(0, opts.limit)
    const last = items.at(-1)
    return { items, nextCursor: rows.length > opts.limit && last ? encodeCursor(last) : null }
  }

  async unreadCount(recipientUserId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.recipientUserId, recipientUserId), isNull(notifications.readAt)))
    return row?.n ?? 0
  }

  async findById(recipientUserId: string, id: string): Promise<Notification | undefined> {
    const [row] = await this.db
      .select()
      .from(notifications)
      .where(and(eq(notifications.recipientUserId, recipientUserId), eq(notifications.id, id)))
      .limit(1)
    return row
  }

  async markRead(recipientUserId: string, id: string, at: Date): Promise<Notification | undefined> {
    const [updated] = await this.db
      .update(notifications)
      .set({ readAt: at })
      .where(
        and(
          eq(notifications.recipientUserId, recipientUserId),
          eq(notifications.id, id),
          isNull(notifications.readAt),
        ),
      )
      .returning()
    return updated ?? (await this.findById(recipientUserId, id))
  }

  async markAllRead(recipientUserId: string, at: Date): Promise<number> {
    const rows = await this.db
      .update(notifications)
      .set({ readAt: at })
      .where(and(eq(notifications.recipientUserId, recipientUserId), isNull(notifications.readAt)))
      .returning({ id: notifications.id })
    return rows.length
  }
}
