import { ValidationError } from './errors.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = '5 MB';

export function tooLargeError(): ValidationError {
  return new ValidationError('The file is too large', [
    { path: 'file', message: `Larger than ${MAX_UPLOAD_LABEL}` },
  ]);
}

export async function readUpload(file: { toBuffer: () => Promise<Buffer>; file: { truncated: boolean } }) {
  const data = await file.toBuffer();
  if (file.file.truncated) throw tooLargeError();
  return { data };
}
