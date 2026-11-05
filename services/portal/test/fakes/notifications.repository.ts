import {
  encodeCursor,
  decodeCursor,
  type ListOptions,
  type NotificationsRepo,
  type Page,
} from '../../src/domain/repositories/notifications.repository.js';
import {
  notificationRow,
  type NewNotification,
  type Notification,
} from '../../src/domain/schema/notifications.js';
import { baseRow } from './ids.js';

export function materializeNotification(row: NewNotification): Notification {
  const base = baseRow();
  return notificationRow({
    id: row.id ?? base.id,
    clinicId: row.clinicId,
    recipientUserId: row.recipientUserId,
    kind: row.kind,
    title: row.title,
    body: row.body,
    data: row.data,
    dedupeKey: row.dedupeKey ?? null,
    readAt: row.readAt ?? null,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  });
}

export class FakeNotificationsRepository implements NotificationsRepo {
  rows: Notification[] = [];

  async insertIgnoringDuplicate(row: NewNotification): Promise<Notification | undefined> {
    if (row.dedupeKey && this.rows.some((n) => n.dedupeKey === row.dedupeKey)) return undefined;
    const created = materializeNotification(row);
    this.rows.push(created);
    return created;
  }
  async list(recipientUserId: string, opts: ListOptions): Promise<Page> {
    const after = opts.cursor ? decodeCursor(opts.cursor) : undefined;
    const sorted = this.rows
      .filter((n) => n.recipientUserId === recipientUserId && (!opts.unreadOnly || n.readAt === null))
      .filter(
        (n) =>
          !after ||
          n.createdAt < after.createdAt ||
          (n.createdAt.getTime() === after.createdAt.getTime() && n.id < after.id),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1));
    const items = sorted.slice(0, opts.limit);
    const last = items.at(-1);
    return { items, nextCursor: sorted.length > opts.limit && last ? encodeCursor(last) : null };
  }
  async unreadCount(recipientUserId: string): Promise<number> {
    return this.rows.filter((n) => n.recipientUserId === recipientUserId && n.readAt === null).length;
  }
  async findById(recipientUserId: string, id: string): Promise<Notification | undefined> {
    return this.rows.find((n) => n.recipientUserId === recipientUserId && n.id === id);
  }
  async markRead(recipientUserId: string, id: string, at: Date): Promise<Notification | undefined> {
    const idx = this.rows.findIndex((n) => n.recipientUserId === recipientUserId && n.id === id);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated: Notification = { ...current, readAt: current.readAt ?? at };
    this.rows[idx] = updated;
    return updated;
  }
  async markAllRead(recipientUserId: string, at: Date): Promise<number> {
    let n = 0;
    this.rows = this.rows.map((row) => {
      if (row.recipientUserId !== recipientUserId || row.readAt !== null) return row;
      n++;
      return { ...row, readAt: at };
    });
    return n;
  }
}
