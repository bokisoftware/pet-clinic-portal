import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../common/auth.js';
import {
  AnalyticsQuery,
  DashboardResponse,
  InsightsQuery,
  InsightsResponse,
} from '../schemas/analytics.schema.js';
import { errorResponses, secured } from '../schemas/common.schema.js';
import type { AnalyticsService } from '../services/analytics.service.js';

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
      async (request) => service.dashboard(request.query.clinicId, request.query.period ?? '30d'),
    );

    app.get(
      '/insights',
      {
        preHandler: requireRole('admin'),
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
          request.query.clinicId,
          request.query.period ?? '30d',
          request.query.refresh ?? false,
        ),
    );
  };
}
