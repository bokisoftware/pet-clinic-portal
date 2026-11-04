import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../../auth/store';
import { ownerUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { NOW, ownerData, ownerHandlers } from '../../../test-utils/owner-fixtures';
import { LocationProbe, renderRoute } from '../../../test-utils/router';
import { OwnerShell } from './OwnerShell';
import {
  handleGetUnreadConversationCount,
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleLogOut,
} from '../../../api/generated/portal/msw.gen';

function renderShell() {
  return renderRoute(null, {
    route: '/portal/north-paws/home',
    routes: [
      {
        path: '/portal/:clinicSlug',
        children: [
          { index: true, element: <LocationProbe /> },
          {
            element: <OwnerShell />,
            children: [
              { path: 'home', element: <div data-testid="home-outlet">home</div> },
              { path: 'pets', element: <div data-testid="pets-outlet">pets</div> },
            ],
          },
        ],
      },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('OwnerShell', () => {
  let logouts = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    logouts = 0;
    setSession('tok', ownerUser);
    server.use(
      handleListNotifications(() => HttpResponse.json({ items: [], nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: 0 })),
      handleGetUnreadConversationCount(() => HttpResponse.json({ count: 2 })),
      handleLogOut(() => {
        logouts++;
        return HttpResponse.json({ ok: true });
      }),
      ...ownerHandlers(ownerData()),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
  });

  it("shows the clinic name, the owner's nav and today's hours in the footer", async () => {
    renderShell();
    expect(screen.getByTestId('home-outlet')).toBeInTheDocument();
    expect(await screen.findByTitle('North Paws')).toBeInTheDocument();
    expect(screen.getByTestId('nav-pets')).toHaveAttribute('href', '/portal/north-paws/pets');
    expect(screen.getByTestId('nav-account')).toHaveAttribute('href', '/portal/north-paws/account');
    expect(screen.getByTestId('shell-user-name')).toHaveTextContent('Mia Owner');
    expect(screen.getByTestId('footer-hours')).toHaveTextContent('Open today 08:00–17:00');
  });

  it('navigates through the nav and logs out to the clinic login', async () => {
    const { user } = renderShell();
    await user.click(screen.getByTestId('nav-pets'));
    expect(screen.getByTestId('pets-outlet')).toBeInTheDocument();
    await user.click(screen.getByTestId('logout-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws'));
    expect(getAuthState().status).toBe('anonymous');
    await waitFor(() => expect(logouts).toBe(1));
  });
});
