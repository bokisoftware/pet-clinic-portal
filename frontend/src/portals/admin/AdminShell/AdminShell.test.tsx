import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../../auth/store';
import { adminUser } from '../../../test-utils/fixtures';
import { setPhone } from '../../../test-utils/media';
import { server } from '../../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../../test-utils/router';
import { AdminShell } from './AdminShell';
import {
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleLogOut,
} from '../../../api/generated/portal/msw.gen';

function renderShell(route = '/admin/clinics') {
  return renderRoute(null, {
    route,
    routes: [
      {
        path: '/admin',
        element: <AdminShell />,
        children: [
          { path: 'clinics', element: <div data-testid="clinics-outlet">clinics</div> },
          { path: 'knowledge', element: <div data-testid="knowledge-outlet">knowledge</div> },
          { path: 'analytics', element: <div data-testid="analytics-outlet">analytics</div> },
        ],
      },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('AdminShell', () => {
  let logouts = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    logouts = 0;
    setPhone(false);
    setSession('tok', adminUser);
    server.use(
      handleListNotifications(() => HttpResponse.json({ items: [], nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: 0 })),
      handleLogOut(() => {
        logouts++;
        return HttpResponse.json({ ok: true });
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('shows the admin navigation, the signed-in admin and the current page', async () => {
    const { user } = renderShell();
    expect(screen.getByTestId('admin-shell')).toBeInTheDocument();
    expect(screen.getByText('Pet Portal Admin')).toBeInTheDocument();
    expect(screen.getByTestId('shell-user-name')).toHaveTextContent('Platform Admin');
    expect(screen.getByTestId('clinics-outlet')).toBeInTheDocument();
    expect(screen.getByTestId('nav-clinics')).toHaveClass('active');
    await user.click(screen.getByTestId('nav-knowledge'));
    expect(screen.getByTestId('knowledge-outlet')).toBeInTheDocument();
    await user.click(screen.getByTestId('nav-analytics'));
    expect(screen.getByTestId('analytics-outlet')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('notification-bell')).toBeInTheDocument());
  });

  it('logs the admin out to the admin login', async () => {
    const { user } = renderShell();
    await user.click(screen.getByTestId('logout-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/login'));
    expect(getAuthState().status).toBe('anonymous');
    expect(logouts).toBe(1);
  });

  it('moves the navigation into a drawer on a phone', async () => {
    setPhone(true);
    const { user } = renderShell('/admin/knowledge');
    expect(screen.queryByTestId('nav-clinics')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(await screen.findByTestId('nav-clinics'));
    expect(screen.getByTestId('clinics-outlet')).toBeInTheDocument();
  });
});
