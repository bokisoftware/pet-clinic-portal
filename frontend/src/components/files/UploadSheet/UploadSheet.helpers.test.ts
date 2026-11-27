import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { ownerUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { createUppy, problemMessage, uploaded } from './UploadSheet.helpers';

const TARGET = {
  endpoint: '/api/v1/pets/p1/photo',
  method: 'PUT',
  accept: 'image/png',
  maxBytes: 1000,
} as const;

function png(bytes = 10) {
  return new File([new Uint8Array(bytes)], 'max.png', { type: 'image/png' });
}

describe('upload sheet helpers', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('reads the field message, then the detail, of a refusal', () => {
    expect(
      problemMessage(JSON.stringify({ detail: 'x', errors: [{ path: 'file', message: 'Not an image' }] })),
    ).toBe('Not an image');
    expect(problemMessage(JSON.stringify({ detail: 'Not your pet' }))).toBe('Not your pet');
    expect(problemMessage('<html>')).toBe('The upload failed. Try again.');
    expect(problemMessage(undefined)).toBe('The upload failed. Try again.');
  });

  it('sends nothing in the demo and says it was refused', async () => {
    const sent = vi.fn();
    server.use(http.put('/api/v1/pets/p1/photo', sent));
    const onRefused = vi.fn();
    const uppy = createUppy(TARGET, { demo: true, onRefused, onError: vi.fn() });
    uppy.addFile({ name: 'max.png', type: 'image/png', data: png() });
    await expect(uppy.upload()).rejects.toThrow();
    expect(onRefused).toHaveBeenCalledTimes(1);
    expect(sent).not.toHaveBeenCalled();
  });

  it('refuses a file over the size limit before any request', () => {
    const uppy = createUppy(TARGET, { demo: false, onRefused: vi.fn(), onError: vi.fn() });
    expect(() => uppy.addFile({ name: 'big.png', type: 'image/png', data: png(2000) })).toThrow();
    expect(() => uppy.addFile({ name: 'a.pdf', type: 'application/pdf', data: png() })).toThrow();
  });

  it('uploads with the session token and reports the server message on a refusal', async () => {
    setSession('tok', ownerUser);
    const seen: (string | null)[] = [];
    server.use(
      http.post('/api/v1/auth/refresh', () => new HttpResponse(null, { status: 401 })),
      http.put('/api/v1/pets/p1/photo', ({ request }) => {
        seen.push(request.headers.get('authorization'));
        return seen.length === 1
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json(
              { detail: 'x', errors: [{ path: 'file', message: 'Not an image' }] },
              { status: 400 },
            );
      }),
    );
    const first = createUppy(TARGET, { demo: false, onRefused: vi.fn(), onError: vi.fn() });
    first.addFile({ name: 'max.png', type: 'image/png', data: png() });
    expect(uploaded((await first.upload()) ?? {})).toBe(true);
    expect(seen[0]).toMatch(/^Bearer /);
    const onError = vi.fn();
    const second = createUppy(TARGET, { demo: false, onRefused: vi.fn(), onError });
    second.addFile({ name: 'max.png', type: 'image/png', data: png() });
    expect(uploaded((await second.upload()) ?? {})).toBe(false);
    expect(onError).toHaveBeenCalledWith('Not an image');
  });
});
