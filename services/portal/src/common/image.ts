import sharp from 'sharp';
import { ValidationError } from './errors.js';
import { MAX_UPLOAD_BYTES, tooLargeError } from './upload.js';

const MAX_EDGE = 1600;
const WEBP_QUALITY = 80;

export type EncodedImage = { data: Buffer; contentType: 'image/webp'; width: number; height: number };

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';

export function sniffImageType(data: Buffer): ImageType | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP')
    return 'image/webp';
  if (data.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = data.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}

export function requireImage(data: Buffer): ImageType {
  if (data.length === 0)
    throw new ValidationError('The file is empty', [{ path: 'file', message: 'Empty file' }]);
  if (data.length > MAX_UPLOAD_BYTES) throw tooLargeError();
  const type = sniffImageType(data);
  if (type === null)
    throw new ValidationError('Unsupported image type', [
      { path: 'file', message: 'Use a JPEG, PNG, WebP or AVIF image' },
    ]);
  return type;
}

export async function reencodeImage(data: Buffer): Promise<EncodedImage> {
  const { data: out, info } = await sharp(data, { failOn: 'error' })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer({ resolveWithObject: true });
  return { data: out, contentType: 'image/webp', width: info.width, height: info.height };
}
