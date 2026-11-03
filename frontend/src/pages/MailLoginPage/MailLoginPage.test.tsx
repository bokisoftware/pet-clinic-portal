import { cleanup, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../auth/store';
import { ownerUser, vetUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { MailLoginPage } from './MailLoginPage';

function renderLogin(route = '/mail/login') {
  return renderRoute(null, {
    route,
    routes: [
      { path: '/mail/login', element: <MailLoginPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
    userOptions: { delay: null },
  });
}

describe('MailLoginPage', () => {
  let logins: Record<string, unknown>[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    logins = [];
    clearSession();
    server.use(
      http.post('/api/v1/auth/login', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        logins.push(body);
        if (body['password'] !== 'Passw0rd!')
          return HttpResponse.json(
            { error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } },
            { status: 401 },
          );
        return HttpResponse.json({ accessToken: 'tok', user: body['clinicSlug'] ? ownerUser : vetUser });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('logs clinic staff in with the app login and opens the mail', async () => {
    const { user } = renderLogin();
    expect(screen.getByRole('heading', { name: 'Mail' })).toBeInTheDocument();
    await user.type(screen.getByTestId('email-input'), 'vet@test.com');
    await user.type(screen.getByTestId('password-input'), 'wrong');
    await user.click(screen.getByTestId('login-button'));
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Invalid credentials');
    await user.clear(screen.getByTestId('password-input'));
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
    expect(logins.at(-1)).toEqual({ email: 'vet@test.com', password: 'Passw0rd!' });
  });

  it('logs a pet owner in through their clinic', async () => {
    const { user } = renderLogin('/mail/login?clinic=north-paws');
    expect(screen.getByTestId('mail-staff-login-link')).toHaveAttribute('href', '/mail/login');
    await user.type(screen.getByTestId('email-input'), 'mia@example.com');
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
    expect(logins[0]).toEqual({ email: 'mia@example.com', password: 'Passw0rd!', clinicSlug: 'north-paws' });
  });

  it('sends someone already signed in straight to the mail', async () => {
    setSession('tok', ownerUser);
    renderLogin();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
  });
});
