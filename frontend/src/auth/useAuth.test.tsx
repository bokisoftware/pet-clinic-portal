import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { recordRequests } from '../test-utils/logic-requests';
import { ownerUser, vetUser } from '../test-utils/fixtures';
import { server } from '../test-utils/msw';
import { createTestQueryClient, TestProviders } from '../test-utils/router';
import { clearSession, getAuthState, setSession } from './store';
import { useAuth, useAuthBootstrap } from './useAuth';
import { handleLogIn, handleLogOut, handleRefreshSession } from '../api/generated/portal/msw.gen';
import type { WrapperProps } from './useAuth.test.types';

function setup() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(['pets'], ['stale']);
  const wrapper = ({ children }: WrapperProps) => (
    <TestProviders queryClient={queryClient}>{children}</TestProviders>
  );
  return { queryClient, ...renderHook(() => useAuth(), { wrapper }) };
}

describe('useAuth', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });
  afterAll(() => server.close());

  it('bootstraps the session from the refresh cookie only once per page load', async () => {
    let refreshes = 0;
    server.use(
      handleRefreshSession(() => {
        refreshes += 1;
        return HttpResponse.json({ accessToken: 'boot', user: vetUser });
      }),
    );
    const first = renderHook(() => useAuthBootstrap());
    await waitFor(() => expect(getAuthState().accessToken).toBe('boot'));
    first.unmount();
    renderHook(() => useAuthBootstrap());
    expect(refreshes).toBe(1);
  });

  it('logs in, clears cached data from a previous user and stores the session', async () => {
    const requests = recordRequests(() => ({ accessToken: 'tok', user: vetUser }));
    const { result, queryClient } = setup();
    let user = null;
    await act(async () => {
      user = await result.current.login({ email: vetUser.email, password: 'pw' });
    });
    expect(user).toEqual(vetUser);
    expect(requests[0]).toMatchObject({
      method: 'POST',
      path: '/api/v1/auth/login',
      body: { email: vetUser.email, password: 'pw' },
    });
    expect(queryClient.getQueryData(['pets'])).toBeUndefined();
    expect(result.current).toMatchObject({ status: 'authenticated', accessToken: 'tok', user: vetUser });
  });

  it('registers an owner into a clinic portal', async () => {
    const requests = recordRequests(() => ({ accessToken: 'tok', user: ownerUser }));
    const { result } = setup();
    const input = {
      clinicSlug: 'north-paws',
      email: ownerUser.email,
      password: 'Passw0rd!',
      displayName: 'Mia Owner',
      phone: '060',
    };
    await act(async () => {
      await result.current.register(input);
    });
    expect(requests[0]).toMatchObject({ path: '/api/v1/auth/register', body: input });
    expect(result.current.user).toEqual(ownerUser);
  });

  it('signs up a new clinic and its manager', async () => {
    const requests = recordRequests(() => ({ accessToken: 'tok', user: vetUser }));
    const { result } = setup();
    const input = {
      clinicName: 'New Clinic',
      address: 'Main 1',
      timezone: 'Europe/Belgrade',
      displayName: 'Dr New',
      email: 'new@test.com',
      password: 'Passw0rd!',
    };
    await act(async () => {
      await result.current.signup(input);
    });
    expect(requests[0]).toMatchObject({ path: '/api/v1/auth/signup', body: input });
    expect(result.current.status).toBe('authenticated');
  });

  it('a failed login leaves the user anonymous and surfaces the API error', async () => {
    server.use(
      handleLogIn(() =>
        HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong' } }, { status: 401 }),
      ),
    );
    const { result } = setup();
    await expect(result.current.login({ email: 'a@b.c', password: 'x' })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    expect(result.current.status).toBe('anonymous');
  });

  it('logs out locally even when the server call fails', async () => {
    setSession('tok', vetUser);
    server.use(handleLogOut(() => HttpResponse.error()));
    const { result, queryClient } = setup();
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.status).toBe('anonymous');
    expect(queryClient.getQueryData(['pets'])).toBeUndefined();
  });
});
