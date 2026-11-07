import { Type, type Static } from '@sinclair/typebox';
import { ServiceHttp, type ServiceClientOptions } from './http.js';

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

const INSIGHTS_TIMEOUT_MS = 5000;

export class InsightsHttpClient implements ClinicInsightsSource {
  private readonly http: ServiceHttp;

  constructor(options: ServiceClientOptions) {
    this.http = new ServiceHttp(options, INSIGHTS_TIMEOUT_MS);
  }

  async retention(clinicId: string): Promise<RetentionFacts | null> {
    const body = await this.http.getChecked(clinicPath(clinicId, 'retention'), Retention);
    return body
      ? { activeClients: body.activeClients, lapsedClients: body.lapsedClients, lapsedRate: body.lapsedRate }
      : null;
  }

  async weeklyFindings(clinicId: string): Promise<WeeklyFinding[] | null> {
    const body = await this.http.getChecked(clinicPath(clinicId, 'weekly-anomalies'), WeeklyAnomalies);
    return body ? body.findings : null;
  }
}

function clinicPath(clinicId: string, path: string): string {
  return `/api/insights/clinics/${encodeURIComponent(clinicId)}/${path}`;
}
