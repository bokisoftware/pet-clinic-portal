import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { errorMessage } from '../http/errors.js';
import type { WarnLogger } from '../observability/logger.js';

export const Retention = Type.Object({
  activeClients: Type.Integer(),
  lapsedClients: Type.Integer(),
  lapsedRate: Type.Union([Type.Number(), Type.Null()]),
});

export const WeeklyAnomalies = Type.Object({
  findings: Type.Array(
    Type.Object({
      metric: Type.Union([
        Type.Literal('bookings'),
        Type.Literal('visits'),
        Type.Literal('no_shows'),
        Type.Literal('cancellations'),
      ]),
      weekStart: Type.String(),
      value: Type.Integer(),
      expected: Type.Number(),
      direction: Type.Union([Type.Literal('up'), Type.Literal('down')]),
    }),
  ),
});

export type RetentionFacts = Static<typeof Retention>;
export type WeeklyFinding = Static<typeof WeeklyAnomalies>['findings'][number];

export interface ClinicInsightsSource {
  retention(clinicId: string): Promise<RetentionFacts | null>;
  weeklyFindings(clinicId: string): Promise<WeeklyFinding[] | null>;
}

export const NO_CLINIC_INSIGHTS: ClinicInsightsSource = {
  retention: async () => null,
  weeklyFindings: async () => null,
};

export type ServiceLogger = WarnLogger;

export async function getChecked<T extends Parameters<typeof Value.Check>[0]>(
  url: string,
  schema: T,
  token: string,
  log: ServiceLogger,
  timeoutMs: number,
  fetchFn: typeof fetch,
): Promise<Static<T> | null> {
  try {
    const response = await fetchFn(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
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

export class InsightsHttpClient implements ClinicInsightsSource {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: () => string,
    private readonly log: ServiceLogger,
    private readonly timeoutMs = 5000,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  private url(clinicId: string, path: string): string {
    return `${this.baseUrl.replace(/\/$/, '')}/api/insights/clinics/${encodeURIComponent(clinicId)}/${path}`;
  }

  async retention(clinicId: string): Promise<RetentionFacts | null> {
    const body = await getChecked(
      this.url(clinicId, 'retention'),
      Retention,
      this.serviceToken(),
      this.log,
      this.timeoutMs,
      this.fetchFn,
    );
    return body
      ? { activeClients: body.activeClients, lapsedClients: body.lapsedClients, lapsedRate: body.lapsedRate }
      : null;
  }

  async weeklyFindings(clinicId: string): Promise<WeeklyFinding[] | null> {
    const body = await getChecked(
      this.url(clinicId, 'weekly-anomalies'),
      WeeklyAnomalies,
      this.serviceToken(),
      this.log,
      this.timeoutMs,
      this.fetchFn,
    );
    return body ? body.findings : null;
  }
}
