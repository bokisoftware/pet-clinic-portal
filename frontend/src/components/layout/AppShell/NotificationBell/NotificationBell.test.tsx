import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Notification } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { server } from '../../../../test-utils/msw';
import { renderWithProviders } from '../../../../test-utils/render';
import { LocationProbe } from '../../../../test-utils/router';
const { handlers, fakeSocket } = vi.hoisted(() => {
  const handlers = new Map<string, Set<Handler>>();
  const fakeSocket = {
    connected: false,
    active: false,
    on: (event: string, h: Handler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(h));
      return fakeSocket;
    },
    off: (event: string, h: Handler) => {
      handlers.get(event)?.delete(h);
      return fakeSocket;
    },
    emit: (event: string, ...args: unknown[]) => {
      for (const h of handlers.get(event) ?? []) h(...args);
    },
    connect: () => undefined,
    disconnect: () => undefined,
  };
  return { handlers, fakeSocket };
});
vi.mock('../../../../realtime/socket', () => ({
  socket: fakeSocket,
  connectSocket: () => undefined,
  disconnectSocket: () => undefined,
}));

import { NotificationBell } from './NotificationBell';
import {
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleMarkAllNotificationsRead,
  handleMarkNotificationRead,
  handleRecordDeliveryClick,
} from '../../../../api/generated/msw.gen';
import type { Handler, RecordedClick } from './NotificationBell.test.types';
import { problem } from '../../../../test-utils/problems';
import { notification } from '../../../../test-utils/records';
import type { NotificationContent, NotificationFields } from '../../../../test-utils/records.types';

const vet = {
  id: 'v1',
  email: 'v@x',
  role: 'vet' as const,
  roles: ['vet' as const],
  displayName: 'Dr',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
};
const n = (id: string, content: NotificationContent, fields: NotificationFields = {}): Notification =>
  notification(content, { id, recipientUserId: 'v1', title: `Booking ${id}`, ...fields });

describe('NotificationBell', () => {
  let unread = 1;
  let items: Notification[] = [];
  const readCalls: string[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
    handlers.clear();
  });
  beforeEach(() => {
    unread = 1;
    items = [
      n('1', { kind: 'appointment.requested', data: { appointmentId: 'a1', petId: 'p1' } }),
      n(
        '2',
        { kind: 'appointment.requested', data: { appointmentId: 'a1', petId: 'p1' } },
        { readAt: '2026-01-02T00:00:00.000Z' },
      ),
    ];
    readCalls.length = 0;
    setSession('tok', vet);
    server.use(
      handleListNotifications(() => HttpResponse.json({ items, nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: unread })),
      handleMarkNotificationRead(({ params }) => {
        readCalls.push(String(params['id']));
        unread = 0;
        return HttpResponse.json({
          ...n(String(params['id']), {
            kind: 'appointment.requested',
            data: { appointmentId: 'a1', petId: 'p1' },
          }),
          readAt: '2026-01-03T00:00:00.000Z',
        });
      }),
    );
  });
  afterEach(() => clearSession());

  it('shows the unread count in the badge and lists the inbox when opened', async () => {
    renderWithProviders(<NotificationBell />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveTextContent('1'));
    await userEvent.click(screen.getByTestId('notification-bell'));
    expect(await screen.findByTestId('notification-menu')).toBeInTheDocument();
    expect(screen.getAllByTestId('notification-item')).toHaveLength(2);
  });

  it('a socket notification:new prepends the item and notification:unread-count updates the badge live', async () => {
    renderWithProviders(<NotificationBell />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveTextContent('1'));
    fakeSocket.emit('notification:new', {
      notification: n(
        '3',
        { kind: 'appointment.requested', data: { appointmentId: 'a1', petId: 'p1' } },
        { title: 'Booking 3' },
      ),
    });
    fakeSocket.emit('notification:unread-count', { count: 2 });
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveTextContent('2'));
    await userEvent.click(screen.getByTestId('notification-bell'));
    const rows = await screen.findAllByTestId('notification-item');
    expect(rows[0]).toHaveTextContent('Booking 3');
  });

  it('clicking an unread item marks it read; the badge is hidden at 0', async () => {
    renderWithProviders(<NotificationBell />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveTextContent('1'));
    await userEvent.click(screen.getByTestId('notification-bell'));
    const rows = await screen.findAllByTestId('notification-item');
    await userEvent.click(rows[0]!);
    await waitFor(() => expect(readCalls).toEqual(['1']));
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveClass(/MuiBadge-invisible/));
  });

  it('shows an empty inbox and disables mark all read when nothing is unread', async () => {
    items = [];
    unread = 0;
    renderWithProviders(<NotificationBell />);
    await userEvent.click(screen.getByTestId('notification-bell'));
    expect(await screen.findByTestId('notification-empty')).toHaveTextContent('No notifications');
    expect(screen.getByTestId('notification-mark-all-read')).toBeDisabled();
  });

  it('mark all read posts read-all and refreshes the badge', async () => {
    let readAll = 0;
    server.use(
      handleMarkAllNotificationsRead(() => {
        readAll++;
        unread = 0;
        return HttpResponse.json({ marked: 1 });
      }),
    );
    renderWithProviders(<NotificationBell />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveTextContent('1'));
    await userEvent.click(screen.getByTestId('notification-bell'));
    await userEvent.click(await screen.findByTestId('notification-mark-all-read'));
    await waitFor(() => expect(readAll).toBe(1));
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toHaveClass(/MuiBadge-invisible/));
  });

  it('shows an error when the inbox cannot be loaded', async () => {
    server.use(handleListNotifications(() => problem(500, 'down')));
    renderWithProviders(<NotificationBell />);
    await userEvent.click(screen.getByTestId('notification-bell'));
    expect(await screen.findByText('Notifications could not be loaded.')).toBeInTheDocument();
  });

  it('selecting an already read item navigates without marking it again', async () => {
    renderWithProviders(<NotificationBell />);
    await userEvent.click(screen.getByTestId('notification-bell'));
    const rows = await screen.findAllByTestId('notification-item');
    await userEvent.click(rows[1]!);
    await waitFor(() => expect(screen.queryByTestId('notification-menu')).not.toBeInTheDocument());
    expect(readCalls).toEqual([]);
  });

  describe('campaign messages', () => {
    const campaign = (link: string | null) =>
      n(
        'c1',
        {
          kind: 'campaign.message',
          data: { deliveryId: 'd1', campaignId: 'k1', title: 'Time for a vaccination check', body: '', link },
        },
        {
          title: 'Time for a vaccination check',
          body: 'A vaccination is due.\n\nBook a visit in the portal.',
        },
      );
    let clicks: RecordedClick[] = [];

    beforeEach(() => {
      clicks = [];
      server.use(
        handleRecordDeliveryClick(async ({ params, request }) => {
          const body = await request.json();
          if (!body) return HttpResponse.json({}, { status: 400 });
          await delay(50);
          clicks.push({
            id: String(params['id']),
            link: body.link,
            at: screen.getByTestId('location').textContent ?? '',
          });
          return new HttpResponse(null, { status: 204 });
        }),
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    it('shows the title and the first line, records the click, then opens the in-app link', async () => {
      items = [campaign('/portal/north-paws/appointments/new')];
      renderWithProviders(
        <>
          <NotificationBell />
          <LocationProbe />
        </>,
      );
      await userEvent.click(screen.getByTestId('notification-bell'));
      const row = await screen.findByTestId('notification-item');
      expect(row).toHaveTextContent('From your clinic');
      expect(row).toHaveTextContent('Time for a vaccination check');
      expect(screen.getByTestId('notification-body')).toHaveTextContent(/^A vaccination is due\.$/);
      await userEvent.click(row);
      await waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/appointments/new'),
      );
      expect(clicks).toEqual([{ id: 'd1', link: '/portal/north-paws/appointments/new', at: '/' }]);
      expect(readCalls).toEqual(['c1']);
    });

    it('opens an external link in a new tab and still records the click', async () => {
      const open = vi.fn();
      vi.stubGlobal('open', open);
      items = [campaign('https://vets.example/news')];
      renderWithProviders(
        <>
          <NotificationBell />
          <LocationProbe />
        </>,
      );
      await userEvent.click(screen.getByTestId('notification-bell'));
      await userEvent.click(await screen.findByTestId('notification-item'));
      expect(open).toHaveBeenCalledWith('https://vets.example/news', '_blank', 'noopener,noreferrer');
      await waitFor(() => expect(clicks).toHaveLength(1));
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    });

    it('stays put when the message has no link', async () => {
      items = [campaign(null)];
      renderWithProviders(
        <>
          <NotificationBell />
          <LocationProbe />
        </>,
      );
      await userEvent.click(screen.getByTestId('notification-bell'));
      await userEvent.click(await screen.findByTestId('notification-item'));
      await waitFor(() => expect(readCalls).toEqual(['c1']));
      expect(clicks).toEqual([]);
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    });

    it('navigates even when recording the click fails', async () => {
      server.use(handleRecordDeliveryClick(() => problem(403, 'Forbidden')));
      items = [campaign('/portal/north-paws/pets')];
      renderWithProviders(
        <>
          <NotificationBell />
          <LocationProbe />
        </>,
      );
      await userEvent.click(screen.getByTestId('notification-bell'));
      await userEvent.click(await screen.findByTestId('notification-item'));
      await waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/pets'),
      );
    });
  });
});
