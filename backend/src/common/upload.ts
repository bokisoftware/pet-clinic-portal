import { ValidationError } from './errors.js'

export async function readUpload(file: { toBuffer: () => Promise<Buffer>; file: { truncated: boolean } }) {
  const data = await file.toBuffer()
  if (file.file.truncated)
    throw new ValidationError('The file is too large', [{ path: 'file', message: 'Larger than 5 MB' }])
  return { data }
}
