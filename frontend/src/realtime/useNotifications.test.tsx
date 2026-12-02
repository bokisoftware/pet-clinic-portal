import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Notification } from '../api/generated';
import { clearSession, setSession } from '../auth/store';
import { vetUser } from '../testing/fixtures';
import { server } from '../testing/msw';
import { createTestQueryClient } from '../testing/router';
import { TestProviders } from '../testing/router';
import { socket } from './socket';
import { useNotifications } from './useNotifications';
import {
  getUnreadNotificationCountQueryKey,
  listNotificationsQueryKey,
} from '../api/generated/@tanstack/react-query.gen';
import {
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleMarkAllNotificationsRead,
  handleMarkNotificationRead,
} from '../api/generated/msw.gen';
import { type InvalidateQueryFilters } from '@tanstack/react-query';
import { notification as buildNotification } from '../testing/records';
import type { NotificationContent, NotificationFields } from '../testing/records';
import type { ReactNode } from 'react';

export type WrapperProps = { children: ReactNode };

export type InvalidateSpy = { mock: { calls: unknown[][] } };

function notification(
  id: string,
  content: NotificationContent,
  fields: NotificationFields = {},
): Notification {
  return buildNotification(content, {
    id,
    clinicId: vetUser.clinicId ?? '',
    recipientUserId: vetUser.id,
    title: `Booking ${id}`,
    body: 'Max on Monday',
    createdAt: '2026-10-30T09:00:00.000Z',
    ...fields,
  });
}

function fire(event: string, payload?: unknown) {
  for (const listener of socket.listeners(event)) listener(payload);
}

function setup() {
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: WrapperProps) => (
    <TestProviders queryClient={queryClient}>{children}</TestProviders>
  );
  return { queryClient, invalidate, ...renderHook(() => useNotifications(), { wrapper }) };
}

function invalidatedKeys(invalidate: InvalidateSpy) {
  return invalidate.mock.calls.map((call) => (call[0] as InvalidateQueryFilters).queryKey);
}

describe('useNotifications', () => {
  let items: Notification[] = [];
  let unread = 0;
  const reads: string[] = [];
  let readAll = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    items = [
      notification('1', { kind: 'appointment.requested', data: { appointmentId: 'appt-1', petId: 'pet-1' } }),
      notification(
        '2',
        { kind: 'appointment.requested', data: { appointmentId: 'appt-1', petId: 'pet-1' } },
        { readAt: '2026-10-30T10:00:00.000Z' },
      ),
    ];
    unread = 1;
    reads.length = 0;
    readAll = 0;
    server.use(
      handleListNotifications(() => HttpResponse.json({ items, nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: unread })),
      handleMarkAllNotificationsRead(() => {
        readAll += 1;
        unread = 0;
        return HttpResponse.json({ updated: 1 });
      }),
      handleMarkNotificationRead(({ params }) => {
        reads.push(String(params['id']));
        return HttpResponse.json(
          notification(
            String(params['id']),
            { kind: 'appointment.requested', data: { appointmentId: 'appt-1', petId: 'pet-1' } },
            { readAt: '2026-10-31T08:00:00.000Z' },
          ),
        );
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('does not load anything while signed out', () => {
    clearSession();
    const { result } = setup();
    expect(result.current.items).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
    expect(socket.listeners('notification:new')).toHaveLength(0);
  });

  it('loads the inbox and the unread count for a signed-in user', async () => {
    setSession('tok', vetUser);
    const { result } = setup();
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.unreadCount).toBe(1);
    expect(result.current.isError).toBe(false);
  });

  it('prepends live notifications without duplicates and refreshes the server data on screen', async () => {
    setSession('tok', vetUser);
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    act(() =>
      fire('notification:new', {
        notification: notification('3', {
          kind: 'appointment.requested',
          data: { appointmentId: 'appt-1', petId: 'pet-1' },
        }),
      }),
    );
    act(() =>
      fire('notification:new', {
        notification: notification(
          '3',
          { kind: 'appointment.requested', data: { appointmentId: 'appt-1', petId: 'pet-1' } },
          { title: 'Updated' },
        ),
      }),
    );
    await waitFor(() => expect(result.current.items.map((n) => n.id)).toEqual(['3', '1', '2']));
    expect(result.current.items[0]?.title).toBe('Updated');
    expect(invalidate).toHaveBeenCalledWith({ predicate: expect.any(Function) });
  });

  it('takes the live unread count and refetches everything after a reconnect', async () => {
    setSession('tok', vetUser);
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));
    act(() => fire('notification:unread-count', { count: 7 }));
    await waitFor(() => expect(result.current.unreadCount).toBe(7));
    act(() => fire('connect'));
    expect(invalidatedKeys(invalidate)).toEqual([
      listNotificationsQueryKey(),
      getUnreadNotificationCountQueryKey(),
    ]);
  });

  it('marking one read swaps it in the list', async () => {
    setSession('tok', vetUser);
    const { result } = setup();
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    await act(async () => {
      await result.current.markRead.mutateAsync({ path: { id: '1' } });
    });
    expect(reads).toEqual(['1']);
    await waitFor(() => expect(result.current.items[0]?.readAt).toBe('2026-10-31T08:00:00.000Z'));
  });

  it('marking all read refetches the inbox and the badge', async () => {
    setSession('tok', vetUser);
    const { result } = setup();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));
    await act(async () => {
      await result.current.markAllRead.mutateAsync({});
    });
    expect(readAll).toBe(1);
    await waitFor(() => expect(result.current.unreadCount).toBe(0));
  });

  it('stops listening when unmounted', async () => {
    setSession('tok', vetUser);
    const { unmount } = setup();
    expect(socket.listeners('notification:new')).toHaveLength(1);
    unmount();
    expect(socket.listeners('notification:new')).toHaveLength(0);
  });
});
