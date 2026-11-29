import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../auth/store';
import { clinic, ownerUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { authResult } from '../../test-utils/owner-session';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { RegisterPage } from '../RegisterPage';
import { OwnerLoginPage } from './OwnerLoginPage';
import { handleGetClinic, handleLogIn, handleRegisterOwner } from '../../api/generated/msw.gen';
import { problem } from '../../test-utils/problems';

function renderAt(route: string) {
  return renderRoute(null, {
    route,
    routes: [
      { path: '/portal/:clinicSlug', element: <OwnerLoginPage /> },
      { path: '/portal/:clinicSlug/register', element: <RegisterPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('owner login and register pages', { timeout: 20_000 }, () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  beforeEach(() => {
    clearSession();
    server.use(
      handleGetClinic(({ params }) =>
        params['slug'] === 'north-paws'
          ? HttpResponse.json(clinic)
          : params['slug'] === 'closed-clinic'
            ? HttpResponse.json({ ...clinic, slug: 'closed-clinic', name: 'Closed', isActive: false })
            : problem(404, 'Clinic not found'),
      ),
    );
  });

  it('shows the clinic name and logs in with the clinic slug', async () => {
    let body: unknown;
    server.use(
      handleLogIn(async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(ownerUser));
      }),
    );
    const { user } = renderAt('/portal/north-paws');
    expect(await screen.findByTestId('login-clinic-name')).toHaveTextContent('North Paws');
    await user.click(screen.getByTestId('login-with-password'));
    await user.type(screen.getByTestId('email-input'), ownerUser.email);
    await user.type(screen.getByTestId('password-input'), 'tall-otter-sails-42');
    await user.click(screen.getByTestId('login-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/home'));
    expect(body).toEqual({
      clinicSlug: 'north-paws',
      email: ownerUser.email,
      password: 'tall-otter-sails-42',
    });
  });

  it('tells the visitor when the clinic address does not exist', async () => {
    renderAt('/portal/nowhere');
    expect(await screen.findByTestId('error-state')).toHaveTextContent('There is no clinic at this address');
  });

  it('disables login for an inactive clinic and hides registration', async () => {
    renderAt('/portal/closed-clinic');
    expect(await screen.findByTestId('clinic-inactive')).toBeInTheDocument();
    expect(screen.getByTestId('login-link-button')).toBeDisabled();
    expect(screen.queryByTestId('register-link')).not.toBeInTheDocument();
  });

  it('redirects an owner of this clinic who is already signed in', () => {
    setSession('tok', ownerUser);
    renderAt('/portal/north-paws');
    expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/home');
  });

  it('registers a new owner and opens their home', async () => {
    let body: unknown;
    server.use(
      handleRegisterOwner(async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(ownerUser), { status: 201 });
      }),
    );
    const { user } = renderAt('/portal/north-paws');
    await user.click(await screen.findByTestId('register-link'));
    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument();
    await user.type(screen.getByTestId('display-name-input'), 'Mia Owner');
    await user.type(screen.getByTestId('email-input'), 'mia@example.com');
    await user.type(screen.getByTestId('phone-input'), '+381601234567');
    await user.click(screen.getByTestId('register-use-password'));
    await user.type(screen.getByTestId('password-input'), 'tall-otter-sails-42');
    await user.click(screen.getByTestId('register-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/home'));
    expect(body).toEqual({
      clinicSlug: 'north-paws',
      displayName: 'Mia Owner',
      email: 'mia@example.com',
      phone: '+381601234567',
      password: 'tall-otter-sails-42',
    });
  });

  it('requires every registration field', async () => {
    const { user } = renderAt('/portal/north-paws/register');
    await user.click(await screen.findByTestId('register-use-password'));
    await user.click(screen.getByTestId('register-button'));
    expect(await screen.findAllByText('Required')).toHaveLength(4);
  });

  it('shows field errors and a general message from a failed registration', async () => {
    let attempt = 0;
    server.use(
      handleRegisterOwner(() => {
        attempt++;
        return attempt === 1
          ? problem(409, 'Taken', [{ path: 'email', message: 'Email already registered' }])
          : problem(403, 'Clinic is not accepting owners');
      }),
    );
    const { user } = renderAt('/portal/north-paws/register');
    await user.type(await screen.findByTestId('display-name-input'), 'Mia');
    await user.type(screen.getByTestId('email-input'), 'mia@example.com');
    await user.type(screen.getByTestId('phone-input'), '123');
    await user.click(screen.getByTestId('register-use-password'));
    await user.type(screen.getByTestId('password-input'), 'tall-otter-sails-42');
    await user.click(screen.getByTestId('register-button'));
    expect(await screen.findByText('Email already registered')).toBeInTheDocument();
    await user.click(screen.getByTestId('register-button'));
    expect(await screen.findByTestId('register-error')).toHaveTextContent('Clinic is not accepting owners');
  });

  it('offers a retry when the clinic cannot be loaded on register', async () => {
    let calls = 0;
    server.use(
      handleGetClinic(() => {
        calls++;
        return calls === 1 ? problem(500, 'boom') : HttpResponse.json(clinic);
      }),
    );
    const { user } = renderAt('/portal/north-paws/register');
    await user.click(await screen.findByTestId('retry-button'));
    expect(await screen.findByTestId('login-link')).toHaveAttribute('href', '/portal/north-paws');
  });
});
