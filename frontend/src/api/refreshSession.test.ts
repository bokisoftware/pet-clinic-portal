import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../auth/store';
import { server } from '../test-utils/msw';
import { vetUser } from '../test-utils/fixtures';
import { handleRefreshSession } from './generated/portal/msw.gen';
import { refreshSession } from './refreshSession';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('refreshSession', () => {
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('clears the session when the refresh is rejected', async () => {
    setSession('old', vetUser);
    server.use(handleRefreshSession(() => HttpResponse.json({}, { status: 401 })));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().status).toBe('anonymous');
  });

  it('treats 204 No Content as no session', async () => {
    server.use(handleRefreshSession(() => new HttpResponse(null, { status: 204 })));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().status).toBe('anonymous');
  });

  it('clears the session when the network fails', async () => {
    setSession('old', vetUser);
    server.use(handleRefreshSession(() => HttpResponse.error()));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().accessToken).toBeNull();
  });

  it('shares one in-flight refresh between concurrent callers', async () => {
    let calls = 0;
    server.use(
      handleRefreshSession(() => {
        calls += 1;
        return HttpResponse.json({ accessToken: 'fresh', user: vetUser });
      }),
    );
    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);
    expect([a, b]).toEqual([true, true]);
    expect(calls).toBe(1);
    expect(getAuthState()).toMatchObject({ status: 'authenticated', accessToken: 'fresh' });
  });
});
