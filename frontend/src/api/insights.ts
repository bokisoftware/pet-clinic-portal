import createClient from 'openapi-fetch';
import type { components, paths } from './insights.generated';
import { authMiddleware } from './client';

export type AppointmentRisk = components['schemas']['AppointmentRisk'];
export type WeightTrend = components['schemas']['WeightTrendResponse'];
export type DemandForecast = components['schemas']['ForecastResponse'];
export type NoShowStats = components['schemas']['NoShowStatsResponse'];
export type ExtractedRecords = components['schemas']['ExtractResponse'];

export const insightsApi = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
});
insightsApi.use(authMiddleware);
