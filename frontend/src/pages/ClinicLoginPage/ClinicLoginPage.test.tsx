import { cleanup, screen, waitFor } from '@testing-library/react';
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
import { handleLogIn } from '../../api/generated/msw.gen';

function renderAt(route: string) {
  return renderRoute(null, {
    route,
    routes: [
      { path: '/login', element: <ClinicLoginPage /> },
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
    const { user } = renderAt('/login');
    await user.click(screen.getByTestId('login-with-password'));
    await user.type(screen.getByTestId('email-input'), vetUser.email);
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today'));
    expect(body).toEqual({ email: vetUser.email, password: 'Passw0rd!' });
  });

  it('sends anyone already signed in straight to their own portal', () => {
    setSession('tok', vetUser);
    renderAt('/login');
    expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today');
    cleanup();
    setSession('tok', ownerUser);
    renderAt('/login');
    expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/home');
  });

  it('links to clinic signup', () => {
    renderAt('/login');
    expect(screen.getByTestId('signup-link')).toHaveAttribute('href', '/signup');
  });

  it('logs an admin in and opens the clinic list', async () => {
    let body: unknown;
    server.use(
      handleLogIn(async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(adminUser));
      }),
    );
    const { user } = renderAt('/admin/login');
    expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument();
    await user.click(screen.getByTestId('login-with-password'));
    await user.type(screen.getByTestId('email-input'), 'admin@test.com');
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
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
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await user.click(screen.getByTestId('home-button'));
    expect(await screen.findByTestId('clinic-login-page')).toBeInTheDocument();
  });
});
