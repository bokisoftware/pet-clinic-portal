import { describe, expect, it } from 'vitest';
import { ValidationError } from './errors.js';
import { requireImage, sniffImageType } from './image.js';
import { MAX_UPLOAD_BYTES } from './upload.js';

const pad = (head: number[]) => Buffer.concat([Buffer.from(head), Buffer.alloc(16)]);
const JPEG = pad([0xff, 0xd8, 0xff, 0xe0]);

describe('sniffImageType', () => {
  it('recognises JPEG, PNG, WebP and AVIF by their magic bytes', () => {
    expect(sniffImageType(JPEG)).toBe('image/jpeg');
    expect(sniffImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImageType(Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8 '), Buffer.alloc(8)]))).toBe(
      'image/webp',
    );
    expect(sniffImageType(Buffer.concat([Buffer.from('\0\0\0 ftypavif'), Buffer.alloc(8)]))).toBe(
      'image/avif',
    );
  });

  it('rejects anything else, including SVG and short buffers', () => {
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffImageType(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(sniffImageType(Buffer.from('GIF89a' + '\0'.repeat(10)))).toBeNull();
  });
});

describe('requireImage', () => {
  const failure = (data: Buffer) => {
    try {
      requireImage(data);
    } catch (error) {
      return error;
    }
    return undefined;
  };

  it('returns the sniffed type of a supported image', () => {
    expect(requireImage(JPEG)).toBe('image/jpeg');
  });

  it('names the file field when the upload is empty, too large or not an image', () => {
    const tooLarge = Buffer.concat([JPEG, Buffer.alloc(MAX_UPLOAD_BYTES)]);
    for (const data of [Buffer.alloc(0), tooLarge, Buffer.from('GIF89a' + '\0'.repeat(10))]) {
      const error = failure(data);
      expect(error).toBeInstanceOf(ValidationError);
      expect(error instanceof ValidationError ? error.fieldErrors : undefined).toEqual([
        { path: 'file', message: expect.any(String) },
      ]);
    }
  });
});
