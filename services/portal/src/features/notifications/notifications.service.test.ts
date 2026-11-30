import { pino } from 'pino';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeNotificationsRepository } from '../../../test/fakes/notifications.repository.js';
import { FakePublisher } from '../../../test/fakes/publisher.js';
import { ForbiddenError } from '../../common/http/errors.js';
import { NotificationsService, type NotifyInput } from './notifications.service.js';

const silent = pino({ level: 'silent' });

describe('NotificationsService', () => {
  let repo: FakeNotificationsRepository;
  let publisher: FakePublisher;
  let clock: FakeClock;
  let service: NotificationsService;

  beforeEach(() => {
    repo = new FakeNotificationsRepository();
    publisher = new FakePublisher();
    clock = new FakeClock();
    service = new NotificationsService(repo, publisher, clock, silent);
  });

  const input = (
    over: Partial<Pick<NotifyInput, 'recipientUserId' | 'title' | 'dedupeKey'>> = {},
  ): NotifyInput => ({
    clinicId: 'c1',
    recipientUserId: 'u1',
    kind: 'appointment.requested',
    title: 'New booking',
    body: 'b',
    data: { petId: 'p1', appointmentId: 'a1' },
    ...over,
  });

  it('persists first, then pushes notification:new and the unread count to the recipient only', async () => {
    const created = await service.notify(input());
    expect(created?.recipientUserId).toBe('u1');
    expect(repo.rows).toHaveLength(1);
    expect(publisher.calls).toEqual([
      { userId: 'u1', event: 'notification:new', payload: { notification: created } },
      { userId: 'u1', event: 'notification:unread-count', payload: { count: 1 } },
    ]);
  });

  it('a duplicate dedupe key is a silent no-op: one row, no second push', async () => {
    const due = (): NotifyInput => ({
      ...input({ dedupeKey: 'vaccination.due:r1' }),
      kind: 'vaccination.due',
      data: { petId: 'p1', recordId: 'r1' },
    });
    await service.notify(due());
    const second = await service.notify(due());
    expect(second).toBeUndefined();
    expect(repo.rows).toHaveLength(1);
    expect(publisher.of('notification:new')).toHaveLength(1);
  });

  it('a failing repository is logged and swallowed, never thrown', async () => {
    repo.insertIgnoringDuplicate = async () => {
      throw new Error('db down');
    };
    await expect(service.notify(input())).resolves.toBeUndefined();
  });

  it('a failing publisher never fails notify', async () => {
    publisher.publish = () => {
      throw new Error('socket down');
    };
    const created = await service.notify(input());
    expect(created).toBeDefined();
    expect(repo.rows).toHaveLength(1);
  });

  it("list returns the caller's inbox newest first with keyset pagination; unreadOnly filters", async () => {
    for (let i = 0; i < 5; i++) {
      clock.advance(1000);
      await repo.insertIgnoringDuplicate({
        ...input({ title: `n${i}` }),
        createdAt: clock.now(),
        dedupeKey: null,
      });
    }
    await repo.insertIgnoringDuplicate({
      ...input({ recipientUserId: 'u2', title: 'other' }),
      dedupeKey: null,
    });
    const page1 = await service.list('u1', { limit: 2 });
    expect(page1.items.map((n) => n.title)).toEqual(['n4', 'n3']);
    expect(page1.nextCursor).not.toBeNull();
    const page2 = await service.list('u1', { limit: 2, cursor: page1.nextCursor! });
    expect(page2.items.map((n) => n.title)).toEqual(['n2', 'n1']);
    const page3 = await service.list('u1', { limit: 2, cursor: page2.nextCursor! });
    expect(page3.items.map((n) => n.title)).toEqual(['n0']);
    expect(page3.nextCursor).toBeNull();
    await service.markRead('u1', page1.items[0]!.id);
    expect((await service.list('u1', { unreadOnly: true, limit: 10 })).items).toHaveLength(4);
  });

  it('markRead: only the recipient may mark; the unread count drops and is pushed', async () => {
    const n = await service.notify(input());
    await service.notify(input({ title: 'second' }));
    publisher.calls = [];
    await expect(service.markRead('u2', n!.id)).rejects.toBeInstanceOf(ForbiddenError);
    const read = await service.markRead('u1', n!.id);
    expect(read.readAt).toEqual(clock.now());
    expect(await service.unreadCount('u1')).toBe(1);
    expect(publisher.calls).toEqual([
      { userId: 'u1', event: 'notification:unread-count', payload: { count: 1 } },
    ]);
  });

  it("markAllRead marks only the caller's unread rows", async () => {
    await service.notify(input());
    await service.notify(input({ title: 'second' }));
    await service.notify(input({ recipientUserId: 'u2' }));
    expect(await service.markAllRead('u1')).toEqual({ marked: 2 });
    expect(await service.unreadCount('u1')).toBe(0);
    expect(await service.unreadCount('u2')).toBe(1);
  });
});
