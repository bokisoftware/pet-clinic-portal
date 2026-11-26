import { errorMessage, UpstreamError, ValidationError } from './errors.js';

const UNCHECKED = 'The file could not be checked right now. Try again in a minute.';
const REFUSED = 'The file was refused.';
const TIMEOUT_MS = 30_000;

type Fetcher = typeof fetch;

async function refusalOf(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string')
      return body.detail;
  } catch {
    return REFUSED;
  }
  return REFUSED;
}

export class UploadScanner {
  constructor(
    private readonly url: string,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  get enabled(): boolean {
    return this.url !== '';
  }

  async check(authorization: string | undefined, data: Buffer): Promise<void> {
    if (!this.enabled) return;
    let response: Response;
    try {
      response = await this.fetcher(this.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/octet-stream',
          ...(authorization ? { authorization } : {}),
        },
        body: new Uint8Array(data),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new UpstreamError(UNCHECKED, { reason: errorMessage(error) });
    }
    if (response.ok) return;
    if (response.status === 422) {
      const detail = await refusalOf(response);
      throw new ValidationError(detail, [{ path: 'file', message: detail }]);
    }
    throw new UpstreamError(UNCHECKED, { status: response.status });
  }
}
