import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../auth/store';
import { adminUser, ownerUser, vetUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { authResult } from '../../test-utils/owner-session';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { AdminLoginPage } from '../AdminLoginPage';
import { NotFoundPage } from '../NotFoundPage';
import { ClinicLoginPage } from './ClinicLoginPage';
import { handleLogIn, handleListDemoAccounts } from '../../api/generated/portal/msw.gen';

function renderAt(route: string) {
  return renderRoute(null, {
    route,
    routes: [
      { path: '/', element: <ClinicLoginPage /> },
      { path: '/admin/login', element: <AdminLoginPage /> },
      { path: '/missing', element: <NotFoundPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('staff and admin login pages', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  beforeEach(() => clearSession());

  it('logs a vet in with the typed credentials and opens today', async () => {
    let body: unknown;
    server.use(
      handleLogIn(async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(vetUser));
      }),
    );
    const { user } = renderAt('/');
    await user.type(screen.getByTestId('email-input'), vetUser.email);
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today'));
    expect(body).toEqual({ email: vetUser.email, password: 'Passw0rd!' });
  });

  it('sends an already signed-in vet straight home but lets an owner see the staff login', () => {
    setSession('tok', vetUser);
    renderAt('/');
    expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today');
  });

  it('keeps an owner on the staff login and links to clinic signup', () => {
    setSession('tok', ownerUser);
    renderAt('/');
    expect(screen.getByTestId('clinic-login-page')).toBeInTheDocument();
    expect(screen.getByTestId('signup-link')).toHaveAttribute('href', '/signup');
  });

  it('logs an admin in through a demo account and opens the clinic list', async () => {
    let body: unknown;
    server.use(
      handleLogIn(async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(adminUser));
      }),
      handleListDemoAccounts({
        body: {
          accounts: [
            {
              portal: 'admin',
              clinicSlug: null,
              label: 'Portal Admin',
              detail: 'Every clinic',
              email: 'admin@test.com',
              password: 'Passw0rd!',
            },
          ],
        },
      }),
    );
    const { user } = renderAt('/admin/login');
    expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument();
    await user.click(await screen.findByTestId('demo-account-button'));
    await user.click(await screen.findByTestId('demo-account-option'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/clinics'));
    expect(body).toEqual({ email: 'admin@test.com', password: 'Passw0rd!', as: 'admin' });
  });

  it('redirects a signed-in admin away from the admin login', () => {
    setSession('tok', adminUser);
    renderAt('/admin/login');
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/clinics');
  });

  it('shows not found with a link home', async () => {
    const { user } = renderAt('/missing');
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    await user.click(screen.getByTestId('home-button'));
    expect(await screen.findByTestId('clinic-login-page')).toBeInTheDocument();
  });
});
