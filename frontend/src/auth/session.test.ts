import { HttpResponse, delay } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { refreshSession } from '../api/refreshSession';
import { server } from '../test-utils/msw';
import { endSession, getAuthState } from './store';
import { handleRefreshSession } from '../api/generated/portal/msw.gen';

const me = {
  id: 'u1',
  email: 'v@x',
  role: 'vet' as const,
  displayName: 'Dr V',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
};

describe('session refresh and logout', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('a refresh that was already running when the user logged out does not log them back in', async () => {
    server.use(
      handleRefreshSession(async () => {
        await delay(30);
        return HttpResponse.json({ accessToken: 'fresh', user: me });
      }),
    );
    const pending = refreshSession();
    endSession();
    expect(await pending).toBe(false);
    expect(getAuthState()).toMatchObject({ status: 'anonymous', accessToken: null });
  });

  it('a refresh without a logout in between restores the session', async () => {
    server.use(handleRefreshSession(() => HttpResponse.json({ accessToken: 'fresh', user: me })));
    expect(await refreshSession()).toBe(true);
    expect(getAuthState()).toMatchObject({ status: 'authenticated', accessToken: 'fresh' });
    endSession();
  });
});
