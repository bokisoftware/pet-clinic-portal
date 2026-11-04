import { within, cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../../auth/store';
import { clinic, vetUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { renderRoute } from '../../../test-utils/router';

const { fakeSocket } = vi.hoisted(() => {
  const fakeSocket = {
    connected: false,
    active: false,
    on: () => fakeSocket,
    off: () => fakeSocket,
    connect: () => undefined,
    disconnect: () => undefined,
  };
  return { fakeSocket };
});
vi.mock('../../../realtime/socket', () => ({
  socket: fakeSocket,
  connectSocket: () => undefined,
  disconnectSocket: () => undefined,
}));

import { VetShell } from './VetShell';
import {
  handleGetClinic,
  handleGetUnreadConversationCount,
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleLogOut,
} from '../../../api/generated/portal/msw.gen';

describe('VetShell', () => {
  let loggedOut = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    loggedOut = 0;
    setSession('tok', vetUser);
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListNotifications(() => HttpResponse.json({ items: [], nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: 0 })),
      handleGetUnreadConversationCount(() => HttpResponse.json({ count: 2 })),
      handleLogOut(() => {
        loggedOut++;
        return HttpResponse.json({ ok: true });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  function renderShell() {
    return renderRoute(null, {
      route: '/clinic/today',
      routes: [
        {
          path: '/clinic',
          element: <VetShell />,
          children: [
            { path: 'today', element: <div data-testid="today-outlet">today</div> },
            { path: 'patients', element: <div data-testid="patients-outlet">patients</div> },
          ],
        },
        { path: '/', element: <div data-testid="clinic-login">login</div> },
      ],
    });
  }

  it('titles the shell with the clinic name and links every vet section', async () => {
    renderShell();
    expect(await screen.findAllByText('North Paws')).not.toHaveLength(0);
    expect(screen.getByTestId('today-outlet')).toBeInTheDocument();
    for (const id of ['nav-today', 'nav-schedule', 'nav-patients', 'nav-billing', 'nav-settings'])
      expect(screen.getByTestId(id)).toBeInTheDocument();
    expect(screen.getByTestId('shell-user-name')).toHaveTextContent('Dr Ann Vet');
    expect(await within(screen.getByTestId('nav-inbox-badge')).findByText('2')).toBeInTheDocument();
    expect(screen.queryByTestId('nav-campaigns')).not.toBeInTheDocument();
  });

  it('links campaigns for a clinic manager', async () => {
    setSession('tok', { ...vetUser, isManager: true });
    renderShell();
    expect(await screen.findByTestId('nav-campaigns')).toHaveAttribute('href', '/clinic/campaigns');
  });

  it('navigates between sections and logs out to the clinic login', async () => {
    const { user, router } = renderShell();
    await user.click(await screen.findByTestId('nav-patients'));
    expect(router.state.location.pathname).toBe('/clinic/patients');
    expect(screen.getByTestId('patients-outlet')).toBeInTheDocument();
    await user.click(screen.getByTestId('logout-button'));
    expect(await screen.findByTestId('clinic-login')).toBeInTheDocument();
    await waitFor(() => expect(loggedOut).toBe(1));
    expect(getAuthState().status).toBe('anonymous');
  });
});
