import { errorMessage } from '../../common/http/errors.js';
import type { Logger } from '../../common/observability/logger.js';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const VERIFY_TIMEOUT_MS = 5000;

export interface HumanCheck {
  readonly required: boolean;
  verify(token: string | undefined, ip: string): Promise<boolean>;
}

export class NoHumanCheck implements HumanCheck {
  readonly required = false;

  async verify(): Promise<boolean> {
    return true;
  }
}

export class TurnstileCheck implements HumanCheck {
  readonly required = true;

  constructor(
    private readonly secret: string,
    private readonly log: Logger,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async verify(token: string | undefined, ip: string): Promise<boolean> {
    if (!token) return false;
    try {
      const response = await this.fetchFn(VERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: this.secret, response: token, remoteip: ip }),
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      });
      const body: unknown = await response.json();
      return typeof body === 'object' && body !== null && 'success' in body && body.success === true;
    } catch (error) {
      this.log.warn({ err: errorMessage(error) }, 'turnstile check failed');
      return false;
    }
  }
}
