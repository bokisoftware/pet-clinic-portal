import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../auth/store';
import { server } from '../test-utils/msw';
import { vetUser } from '../test-utils/fixtures';
import { api, ApiError, errorMessage, fieldErrorsOf, refreshSession, unwrap } from './client';

function result(status: number, error?: unknown, data?: unknown) {
  return { data, error, response: new Response(null, { status }) };
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('unwrap', () => {
  it('returns the data of a successful response', () => {
    expect(unwrap({ data: { id: 1 }, response: new Response(null, { status: 200 }) })).toEqual({ id: 1 });
  });

  it('turns an API error body into an ApiError with code, message and details', () => {
    const details = [{ path: 'email', message: 'taken' }];
    try {
      unwrap(result(409, { error: { code: 'CONFLICT', message: 'Email taken', details } }));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Email taken', details });
      expect((error as ApiError).name).toBe('ApiError');
    }
  });

  it('turns RFC 7807 problem details into an ApiError preferring detail over title', () => {
    expect(() => unwrap(result(402, { title: 'Payment', detail: 'Card declined' }))).toThrow('Card declined');
    expect(() => unwrap(result(404, { title: 'Not found' }))).toThrow('Not found');
    try {
      unwrap(result(404, { title: 'Not found' }));
    } catch (error) {
      expect(error).toMatchObject({ status: 404, code: 'PROBLEM' });
    }
  });

  it('falls back to a status message for unknown bodies and for missing data', () => {
    expect(() => unwrap(result(500, 'boom'))).toThrow('Request failed with status 500');
    expect(() => unwrap(result(500, { error: null }))).toThrow('Request failed with status 500');
    expect(() => unwrap(result(200))).toThrow(ApiError);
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
    server.use(http.post('*/api/v1/auth/refresh', () => HttpResponse.json({}, { status: 401 })));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().status).toBe('anonymous');
  });

  it('treats 204 No Content as no session', async () => {
    server.use(http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 204 })));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().status).toBe('anonymous');
  });

  it('clears the session when the network fails', async () => {
    setSession('old', vetUser);
    server.use(http.post('*/api/v1/auth/refresh', () => HttpResponse.error()));
    expect(await refreshSession()).toBe(false);
    expect(getAuthState().accessToken).toBeNull();
  });

  it('shares one in-flight refresh between concurrent callers', async () => {
    let calls = 0;
    server.use(
      http.post('*/api/v1/auth/refresh', () => {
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

describe('auth middleware', () => {
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('sends the access token as a bearer header', async () => {
    setSession('tok-1', vetUser);
    let seen: string | null = null;
    server.use(
      http.get('*/api/v1/me', ({ request }) => {
        seen = request.headers.get('authorization');
        return HttpResponse.json(vetUser);
      }),
    );
    const res = await api.GET('/api/v1/me');
    expect(res.data).toEqual(vetUser);
    expect(seen).toBe('Bearer tok-1');
  });

  it('refreshes after a 401 and retries the request with the new token', async () => {
    setSession('expired', vetUser);
    const seen: (string | null)[] = [];
    let bodies: unknown[] = [];
    server.use(
      http.patch('*/api/v1/me', async ({ request }) => {
        seen.push(request.headers.get('authorization'));
        bodies = [...bodies, await request.json()];
        if (request.headers.get('authorization') === 'Bearer expired')
          return HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'expired' } }, { status: 401 });
        return HttpResponse.json({ ...vetUser, displayName: 'Dr New' });
      }),
      http.post('*/api/v1/auth/refresh', () => HttpResponse.json({ accessToken: 'renewed', user: vetUser })),
    );
    const res = await api.PATCH('/api/v1/me', { body: { displayName: 'Dr New' } });
    expect(res.data?.displayName).toBe('Dr New');
    expect(seen).toEqual(['Bearer expired', 'Bearer renewed']);
    expect(bodies).toEqual([{ displayName: 'Dr New' }, { displayName: 'Dr New' }]);
  });

  it('returns the original 401 when the refresh fails', async () => {
    setSession('expired', vetUser);
    server.use(
      http.get('*/api/v1/me', () =>
        HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'expired' } }, { status: 401 }),
      ),
      http.post('*/api/v1/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    const res = await api.GET('/api/v1/me');
    expect(res.response.status).toBe(401);
    expect(() => unwrap(res)).toThrow('expired');
    expect(getAuthState().status).toBe('anonymous');
  });

  it('never tries to refresh a failing auth endpoint', async () => {
    let refreshes = 0;
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json({ error: { code: 'INVALID', message: 'Wrong password' } }, { status: 401 }),
      ),
      http.post('*/api/v1/auth/refresh', () => {
        refreshes += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    const res = await api.POST('/api/v1/auth/login', { body: { email: 'a@b.c', password: 'x' } });
    expect(res.response.status).toBe(401);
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
