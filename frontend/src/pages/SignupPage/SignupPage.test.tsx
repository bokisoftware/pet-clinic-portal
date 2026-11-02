import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getAuthState } from '../../auth/store';
import { managerUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { authResult } from '../../test-utils/owner-session';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { SignupPage } from './SignupPage';

function renderSignup() {
  return renderRoute(null, {
    route: '/signup',
    routes: [
      { path: '/signup', element: <SignupPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('SignupPage', { timeout: 20_000 }, () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  beforeEach(() => clearSession());

  it('requires every field and an 8 character password before posting', async () => {
    let calls = 0;
    server.use(
      http.post('/api/v1/auth/signup', () => {
        calls++;
        return HttpResponse.json(authResult(managerUser), { status: 201 });
      }),
    );
    const { user } = renderSignup();
    await user.type(screen.getByTestId('signup-password-input'), 'short');
    await user.click(screen.getByTestId('signup-button'));
    expect(await screen.findByText('Clinic name is required')).toBeInTheDocument();
    expect(screen.getByText('Address is required')).toBeInTheDocument();
    expect(screen.getByText('Your name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('posts trimmed values to /auth/signup, signs in and opens the vet home', async () => {
    let body: unknown;
    server.use(
      http.post('/api/v1/auth/signup', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authResult(managerUser), { status: 201 });
      }),
    );
    const { user } = renderSignup();
    await user.type(screen.getByTestId('signup-clinicName-input'), '  Happy Tails ');
    await user.type(screen.getByTestId('signup-address-input'), ' Main 2 ');
    await user.type(screen.getByTestId('signup-displayName-input'), ' Dr Ana ');
    await user.type(screen.getByTestId('signup-email-input'), ' ana@test.com ');
    await user.type(screen.getByTestId('signup-password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('signup-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today'));
    expect(body).toEqual({
      clinicName: 'Happy Tails',
      address: 'Main 2',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      displayName: 'Dr Ana',
      email: 'ana@test.com',
      password: 'Passw0rd!',
    });
    expect(getAuthState().user?.email).toBe(managerUser.email);
  });

  it('puts the field errors of a 409 next to the fields', async () => {
    server.use(
      http.post('/api/v1/auth/signup', () =>
        HttpResponse.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'Already taken',
              details: [{ path: 'email', message: 'This email is already registered' }],
            },
          },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderSignup();
    await user.type(screen.getByTestId('signup-clinicName-input'), 'Happy Tails');
    await user.type(screen.getByTestId('signup-address-input'), 'Main 2');
    await user.type(screen.getByTestId('signup-displayName-input'), 'Dr Ana');
    await user.type(screen.getByTestId('signup-email-input'), 'ana@test.com');
    await user.type(screen.getByTestId('signup-password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('signup-button'));
    expect(await screen.findByText('This email is already registered')).toBeInTheDocument();
    expect(screen.queryByTestId('signup-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('shows the server message when a 409 has no field details', async () => {
    server.use(
      http.post('/api/v1/auth/signup', () =>
        HttpResponse.json(
          { error: { code: 'CONFLICT', message: 'A clinic with this name already exists' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderSignup();
    await user.type(screen.getByTestId('signup-clinicName-input'), 'Happy Tails');
    await user.type(screen.getByTestId('signup-address-input'), 'Main 2');
    await user.type(screen.getByTestId('signup-displayName-input'), 'Dr Ana');
    await user.type(screen.getByTestId('signup-email-input'), 'ana@test.com');
    await user.type(screen.getByTestId('signup-password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('signup-button'));
    expect(await screen.findByTestId('signup-error')).toHaveTextContent(
      'A clinic with this name already exists',
    );
  });
});
