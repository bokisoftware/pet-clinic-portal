import '../../common/ai/features.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { AnalyticsQuery, DashboardResponse, InsightsQuery, InsightsResponse } from './analytics.schema.js';
import { errorResponses, secured } from '../../common/schema.js';
import type { AnalyticsService } from './analytics.service.js';
import type { AnalyticsRange } from './analytics.types.js';

function rangeOf(query: { period?: AnalyticsRange['period']; from?: string; to?: string }): AnalyticsRange {
  const custom = query.period === 'custom' || (query.period === undefined && query.from !== undefined);
  return custom ? { period: 'custom', from: query.from, to: query.to } : { period: query.period ?? '30d' };
}

export function analyticsController(service: AnalyticsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/dashboard',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'getAnalyticsDashboard',
          tags: ['admin'],
          summary:
            'Dashboard figures for one clinic or every clinic except the demo sandboxes (admin): KPIs against the period before, weekly outcomes, no-show trend, new patients, visit reasons, species and busiest times',
          ...secured,
          querystring: AnalyticsQuery,
          response: { 200: DashboardResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => service.dashboard(request.user, request.query.clinicId, rangeOf(request.query)),
    );

    app.get(
      '/insights',
      {
        preHandler: requireRole('admin'),
        config: { ai: 'analytics_insights' },
        schema: {
          operationId: 'getAnalyticsInsights',
          tags: ['admin'],
          summary:
            'An AI reading of the dashboard figures (admin): three to six findings, each citing the figure it rests on, and follow-up questions; cached per clinic, period and day',
          ...secured,
          querystring: InsightsQuery,
          response: { 200: InsightsResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) =>
        service.insights(
          request.user,
          request.query.clinicId,
          rangeOf(request.query),
          request.query.refresh ?? false,
        ),
    );
  };
}
