import { cleanup, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../auth/store';
import { clinic, ownerUser, vetUser } from '../../test-utils/fixtures';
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
  let lookups: string[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    logins = [];
    clearSession();
    lookups = [];
    server.use(
      http.get('/api/v1/clinics/:slug', ({ params }) => {
        lookups.push(String(params['slug']));
        if (params['slug'] === 'north-paws') return HttpResponse.json(clinic);
        if (params['slug'] === 'old-vets')
          return HttpResponse.json({ ...clinic, slug: 'old-vets', name: 'Old Vets', isActive: false });
        return HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Clinic not found' } },
          { status: 404 },
        );
      }),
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

  it('logs a pet owner in through a clinic link', async () => {
    const { user } = renderLogin('/mail/login?clinic=north-paws');
    expect(screen.getByTestId('mail-owner-switch').querySelector('input')).toBeChecked();
    expect(await screen.findByTestId('mail-clinic-name')).toHaveTextContent('North Paws');
    await user.type(screen.getByTestId('email-input'), 'mia@example.com');
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
    expect(logins[0]).toEqual({ email: 'mia@example.com', password: 'Passw0rd!', clinicSlug: 'north-paws' });
  });

  it('lets a pet owner choose the clinic on the page, by address or link', async () => {
    const { user } = renderLogin();
    expect(screen.queryByTestId('mail-clinic-step')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('mail-owner-switch'));
    expect(screen.queryByTestId('email-input')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('mail-clinic-button'));
    expect(screen.getByText('Enter the address of your clinic’s portal.')).toBeInTheDocument();
    await user.type(screen.getByTestId('mail-clinic-input'), 'Nowhere Vets');
    await user.click(screen.getByTestId('mail-clinic-button'));
    expect(await screen.findByText(/No clinic has this address/)).toBeInTheDocument();
    expect(lookups).toEqual(['nowhere-vets']);
    expect(screen.getByTestId('mail-clinic-input')).toHaveValue('nowhere-vets');
    await user.clear(screen.getByTestId('mail-clinic-input'));
    await user.type(screen.getByTestId('mail-clinic-input'), 'https://pets.example/portal/north-paws/home');
    await user.click(screen.getByTestId('mail-clinic-button'));
    expect(await screen.findByTestId('mail-clinic-name')).toHaveTextContent('North Paws');
    await user.type(screen.getByTestId('email-input'), 'mia@example.com');
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
    expect(logins[0]).toEqual({ email: 'mia@example.com', password: 'Passw0rd!', clinicSlug: 'north-paws' });
  });

  it('changes the clinic, goes back to the staff login and blocks an inactive clinic', async () => {
    const { user } = renderLogin('/mail/login?clinic=old-vets');
    expect(await screen.findByTestId('clinic-inactive')).toBeInTheDocument();
    expect(screen.getByTestId('login-button')).toBeDisabled();
    await user.click(screen.getByTestId('mail-change-clinic'));
    expect(await screen.findByTestId('mail-clinic-step')).toBeInTheDocument();
    await user.click(screen.getByTestId('mail-owner-switch'));
    expect(screen.queryByTestId('mail-clinic-step')).not.toBeInTheDocument();
    await user.type(screen.getByTestId('email-input'), 'vet@test.com');
    await user.type(screen.getByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
    expect(logins[0]).toEqual({ email: 'vet@test.com', password: 'Passw0rd!' });
  });

  it('sends someone already signed in straight to the mail', async () => {
    setSession('tok', ownerUser);
    renderLogin();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/mail$/));
  });
});
