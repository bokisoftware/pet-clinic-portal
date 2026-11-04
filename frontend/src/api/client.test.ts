import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../auth/store';
import { server } from '../test-utils/msw';
import { vetUser } from '../test-utils/fixtures';
import { getMe, logIn, updateMe } from './generated/portal';
import { handleGetMe, handleLogIn, handleRefreshSession, handleUpdateMe } from './generated/portal/msw.gen';
import { ApiError, errorMessage, fieldErrorsOf, refreshSession, toApiError } from './client';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const unauthorized = () =>
  HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'expired' } }, { status: 401 });

describe('toApiError', () => {
  it('reads the api error body: code, message and field details', () => {
    const details = [{ path: 'email', message: 'taken' }];
    const error = toApiError({ error: { code: 'CONFLICT', message: 'Email taken', details } }, 409);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Email taken', details });
    expect(error.name).toBe('ApiError');
  });

  it('reads problem details, preferring detail over title', () => {
    expect(toApiError({ title: 'Payment', detail: 'Card declined' }, 402).message).toBe('Card declined');
    expect(toApiError({ title: 'Not found' }, 404)).toMatchObject({ status: 404, code: 'PROBLEM' });
  });

  it('turns validation problems into field errors', () => {
    const error = toApiError({ title: 'Invalid', errors: { Name: ['Required'] } }, 400);
    expect(error).toMatchObject({ code: 'VALIDATION', message: 'Required' });
    expect(fieldErrorsOf(error)).toEqual([{ path: 'Name', message: 'Required' }]);
  });

  it('falls back to the status for anything else', () => {
    expect(toApiError('boom', 500).message).toBe('Request failed with status 500');
    expect(toApiError({ error: null }, 500).code).toBe('UNKNOWN');
  });
});

describe('fieldErrorsOf', () => {
  it('extracts only well-formed field errors from an ApiError', () => {
    const err = new ApiError(400, 'VALIDATION', 'bad', [
      { path: 'name', message: 'Required' },
      { path: 3, message: 'bad path' },
      null,
      'text',
    ]);
    expect(fieldErrorsOf(err)).toEqual([{ path: 'name', message: 'Required' }]);
  });

  it('returns nothing for plain errors or errors without a details list', () => {
    expect(fieldErrorsOf(new Error('x'))).toEqual([]);
    expect(fieldErrorsOf(new ApiError(400, 'X', 'x', { path: 'a' }))).toEqual([]);
  });
});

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
});

describe('errorMessage', () => {
  it('uses the API message and falls back for anything else', () => {
    expect(errorMessage(new ApiError(409, 'CONFLICT', 'Slug taken'), 'Saving failed')).toBe('Slug taken');
    expect(errorMessage(new Error('boom'), 'Saving failed')).toBe('Saving failed');
    expect(errorMessage(undefined, 'Saving failed')).toBe('Saving failed');
  });
});
