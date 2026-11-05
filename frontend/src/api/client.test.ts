import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../auth/store';
import { server } from '../test-utils/msw';
import { vetUser } from '../test-utils/fixtures';
import { getMe, logIn, updateMe } from './generated/portal';
import { handleGetMe, handleLogIn, handleRefreshSession, handleUpdateMe } from './generated/portal/msw.gen';
import { listInvoices } from './generated/billing';
import { handleListInvoices } from './generated/billing/msw.gen';
import { ApiError } from './apiError';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const unauthorized = () =>
  HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'expired' } }, { status: 401 });

describe('the generated clients', () => {
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('send the access token as a bearer header', async () => {
    setSession('tok-1', vetUser);
    let seen: string | null = null;
    server.use(
      handleGetMe(({ request }) => {
        seen = request.headers.get('authorization');
        return HttpResponse.json(vetUser);
      }),
    );
    const { data } = await getMe();
    expect(data).toEqual(vetUser);
    expect(seen).toBe('Bearer tok-1');
  });

  it('refresh after a 401 and retry the request with the new token', async () => {
    setSession('expired', vetUser);
    const seen: (string | null)[] = [];
    let bodies: unknown[] = [];
    server.use(
      handleUpdateMe(async ({ request }) => {
        seen.push(request.headers.get('authorization'));
        bodies = [...bodies, await request.json()];
        if (request.headers.get('authorization') === 'Bearer expired') return unauthorized();
        return HttpResponse.json({ ...vetUser, displayName: 'Dr New' });
      }),
      handleRefreshSession({ body: { accessToken: 'renewed', user: vetUser } }),
    );
    const { data } = await updateMe({ body: { displayName: 'Dr New' } });
    expect(data.displayName).toBe('Dr New');
    expect(seen).toEqual(['Bearer expired', 'Bearer renewed']);
    expect(bodies).toEqual([{ displayName: 'Dr New' }, { displayName: 'Dr New' }]);
  });

  it('throw the original 401 as an ApiError when the refresh fails', async () => {
    setSession('expired', vetUser);
    server.use(
      handleGetMe(unauthorized),
      handleRefreshSession(() => HttpResponse.json({}, { status: 401 })),
    );
    await expect(getMe()).rejects.toMatchObject({ status: 401, message: 'expired' });
    expect(getAuthState().status).toBe('anonymous');
  });

  it('never try to refresh a failing auth endpoint', async () => {
    let refreshes = 0;
    server.use(
      handleLogIn(() =>
        HttpResponse.json({ error: { code: 'INVALID', message: 'Wrong password' } }, { status: 401 }),
      ),
      handleRefreshSession(() => {
        refreshes += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await expect(logIn({ body: { email: 'a@b.c', password: 'x' } })).rejects.toBeInstanceOf(ApiError);
    expect(refreshes).toBe(0);
  });

  it('read each service error body with that service schema', async () => {
    setSession('tok', vetUser);
    server.use(
      handleListInvoices(() =>
        HttpResponse.json({ title: 'Invalid', errors: { PageSize: ['Too large'] } }, { status: 400 }),
      ),
    );
    await expect(listInvoices()).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION',
      details: [{ path: 'PageSize', message: 'Too large' }],
    });
  });
});
