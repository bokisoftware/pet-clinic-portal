import { describe, expect, it, vi } from 'vitest';
import { UpstreamError, ValidationError } from './errors.js';
import { UploadScanner } from './upload-scan.js';

const DATA = Buffer.from('bytes');

describe('UploadScanner', () => {
  it('does nothing without a scan address', async () => {
    const fetcher = vi.fn();
    const scanner = new UploadScanner('', fetcher);
    expect(scanner.enabled).toBe(false);
    await scanner.check('Bearer t', DATA);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('posts the bytes with the caller’s token and accepts a clean verdict', async () => {
    const sent: { url: string; init: RequestInit }[] = [];
    const fetcher: typeof fetch = async (url, init = {}) => {
      sent.push({ url: String(url), init });
      return Response.json({ verdict: 'clean' });
    };
    await new UploadScanner('http://documents:8000/internal/scan', fetcher).check('Bearer t', DATA);
    expect(sent[0]?.url).toBe('http://documents:8000/internal/scan');
    expect(sent[0]?.init.method).toBe('POST');
    expect(sent[0]?.init.headers).toMatchObject({
      authorization: 'Bearer t',
      'content-type': 'application/octet-stream',
    });
    const body = sent[0]?.init.body;
    expect(body instanceof Uint8Array && Buffer.from(body).toString()).toBe('bytes');
  });
    expect(Buffer.from(init.body as Uint8Array).toString()).toBe('bytes');
  });

  it('turns a refusal into a field error with the scanner’s reason', async () => {
    const refusing = vi.fn(async () =>
      Response.json({ detail: 'The image was refused: it looks explicit' }, { status: 422 }),
    );
    const refused = new UploadScanner('http://x/scan', refusing).check(undefined, DATA);
    await expect(refused).rejects.toBeInstanceOf(ValidationError);
    await expect(refused).rejects.toMatchObject({
      message: 'The image was refused: it looks explicit',
      fieldErrors: [{ path: 'file', message: 'The image was refused: it looks explicit' }],
    });
    const bare = vi.fn(async () => new Response('nope', { status: 422 }));
    await expect(new UploadScanner('http://x/scan', bare).check(undefined, DATA)).rejects.toMatchObject({
      message: 'The file was refused.',
    });
  });

  it('fails closed when the scanner is down or errors', async () => {
    const down = vi.fn(async () => {
      throw new Error('connect ECONNREFUSED');
    });
    await expect(new UploadScanner('http://x/scan', down).check(undefined, DATA)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    const broken = vi.fn(async () => new Response('', { status: 503 }));
    await expect(new UploadScanner('http://x/scan', broken).check(undefined, DATA)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });
});
