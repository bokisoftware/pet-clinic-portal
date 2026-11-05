import { describe, expect, it } from 'vitest';
import { photoReply } from './photo-reply.js';

const photo = { sha256: 'abc', contentType: 'image/webp', byteSize: 3, data: Buffer.from('xyz') };

describe('photoReply', () => {
  it('sends the bytes with an ETag and a private cache policy', () => {
    expect(photoReply(undefined, photo)).toEqual({
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': '3',
        ETag: '"abc"',
        'Cache-Control': 'private, no-cache',
      },
      body: photo.data,
    });
  });

  it('answers 304 without a body when the browser already has this version', () => {
    expect(photoReply('"abc"', photo)).toEqual({ status: 304, headers: { ETag: '"abc"' }, body: undefined });
    expect(photoReply('"old"', photo).status).toBe(200);
  });
});
