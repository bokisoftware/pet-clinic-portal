import type { Static, TSchema } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { errorMessage } from '../http/errors.js';
import type { WarnLogger } from '../observability/logger.js';

export type ServiceClientOptions = {
  baseUrl: string;
  serviceToken: () => string;
  log: WarnLogger;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
};

export class ServiceHttp {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(
    private readonly options: ServiceClientOptions,
    defaultTimeoutMs: number,
  ) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async getChecked<T extends TSchema>(path: string, schema: T): Promise<Static<T> | null> {
    const url = `${this.baseUrl}${path}`;
    const { log } = this.options;
    try {
      const response = await this.fetchFn(url, {
        headers: { authorization: `Bearer ${this.options.serviceToken()}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        log.warn({ status: response.status, url }, 'service answered with an error');
        return null;
      }
      const body: unknown = await response.json();
      if (!Value.Check(schema, body)) {
        log.warn({ url }, 'service sent an unexpected body');
        return null;
      }
      return body;
    } catch (error) {
      log.warn({ err: errorMessage(error), url }, 'service unreachable');
      return null;
    }
  }
}
