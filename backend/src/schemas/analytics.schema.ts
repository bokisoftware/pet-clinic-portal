import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateOnly, DateTimeOut, Id, Nullable } from './common.schema.js';

const Period = Type.Union([Type.Literal('30d'), Type.Literal('90d'), Type.Literal('12m')], {
  description:
    'The last 30 days, 90 days or 12 months, ending yesterday (UTC); compared with the same span before',
});

const KpiId = Type.Union([
  Type.Literal('appointments'),
  Type.Literal('completion_rate'),
  Type.Literal('no_show_rate'),
  Type.Literal('new_patients'),
  Type.Literal('active_owners'),
  Type.Literal('revenue'),
  Type.Literal('ai_requests'),
]);

const Tone = Type.Union([Type.Literal('good'), Type.Literal('watch'), Type.Literal('bad')]);
const Count = Type.Integer({ minimum: 0 });
const Species = Type.Union([
  Type.Literal('dog'),
  Type.Literal('cat'),
  Type.Literal('rabbit'),
  Type.Literal('bird'),
  Type.Literal('reptile'),
  Type.Literal('other'),
]);

export const AnalyticsQuery = Type.Object({
  clinicId: AdminClinicId,
  period: Type.Optional(Period),
});

export const InsightsQuery = Type.Composite([
  AnalyticsQuery,
  Type.Object({ refresh: Type.Optional(Type.Boolean()) }),
]);

export const DashboardResponse = Type.Object(
  {
    clinicId: Nullable(Id),
    clinicName: Nullable(Type.String()),
    period: Period,
    from: DateOnly,
    to: DateOnly,
    previousFrom: DateOnly,
    previousTo: DateOnly,
    generatedAt: DateTimeOut,
    kpis: Type.Array(
      Type.Object({
        id: KpiId,
        label: Type.String(),
        unit: Type.Union([Type.Literal('count'), Type.Literal('rate'), Type.Literal('money')]),
        value: Nullable(Type.Number()),
        previous: Nullable(Type.Number()),
        change: Nullable(
          Type.Number({
            description: 'Relative change for counts and money, points (0.01 = 1 point) for rates',
          }),
        ),
        currency: Nullable(Type.String()),
        platformWide: Type.Boolean(),
      }),
    ),
    appointmentsByWeek: Type.Array(
      Type.Object({
        start: DateOnly,
        end: DateOnly,
        completed: Count,
        cancelled: Count,
        noShow: Count,
        open: Count,
      }),
    ),
    noShowTrend: Type.Array(
      Type.Object({
        start: DateOnly,
        end: DateOnly,
        noShows: Count,
        finished: Count,
        rate: Nullable(Type.Number()),
      }),
    ),
    newPatients: Type.Object({
      unit: Type.Union([Type.Literal('week'), Type.Literal('month')]),
      buckets: Type.Array(Type.Object({ start: DateOnly, end: DateOnly, count: Count })),
    }),
    visitReasons: Type.Object({
      total: Count,
      other: Count,
      items: Type.Array(Type.Object({ reason: Type.String(), count: Count, share: Type.Number() })),
    }),
    speciesMix: Type.Object({
      total: Count,
      items: Type.Array(Type.Object({ species: Species, count: Count, share: Type.Number() })),
    }),
    busiestTimes: Type.Object({
      cells: Type.Array(
        Type.Object({
          weekday: Type.Integer({ minimum: 1, maximum: 7 }),
          hour: Type.Integer(),
          count: Count,
        }),
      ),
      byWeekday: Type.Array(Type.Object({ weekday: Type.Integer({ minimum: 1, maximum: 7 }), count: Count })),
      byHour: Type.Array(Type.Object({ hour: Type.Integer(), count: Count })),
    }),
  },
  { $id: 'AnalyticsDashboard' },
);

export const InsightsResponse = Type.Object(
  {
    clinicId: Nullable(Id),
    period: Period,
    generatedAt: DateTimeOut,
    writtenBy: Type.Union([Type.Literal('model'), Type.Literal('rules')]),
    findings: Type.Array(
      Type.Object({
        headline: Type.String(),
        text: Type.String(),
        figure: Type.String({ description: 'The KPI or chart id the finding rests on' }),
        tone: Tone,
      }),
    ),
    followUps: Type.Array(Type.String()),
  },
  { $id: 'AnalyticsInsights' },
);
