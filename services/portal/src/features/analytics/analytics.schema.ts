import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateOnly, DateTimeOut, Id, Nullable, StringEnum } from '../../common/schema.js';
import { SpeciesSchema } from '../pets/pets.schema.js';
import { TONES } from '../../common/vocabulary.js';

export const ANALYTICS_PERIODS = ['30d', '90d', '12m', 'custom'] as const;
export const KPI_UNITS = ['count', 'rate', 'money'] as const;
const Period = StringEnum(ANALYTICS_PERIODS, {
  title: 'AnalyticsPeriod',
  description:
    'The last 30 days, 90 days or 12 months, ending yesterday (UTC), or custom with from and to; compared with the same span before',
});

const KpiId = StringEnum(
  [
    'appointments',
    'completion_rate',
    'no_show_rate',
    'new_patients',
    'active_owners',
    'revenue',
    'ai_requests',
  ],
  { title: 'KpiId' },
);

export const ToneSchema = StringEnum(TONES, { title: 'Tone' });
export const WrittenBySchema = StringEnum(['model', 'rules'], { title: 'WrittenBy' });
const Count = Type.Integer({ minimum: 0 });
const Weekday = Type.Integer({ minimum: 1, maximum: 7 });

export const AnalyticsQuery = Type.Object({
  clinicId: AdminClinicId,
  period: Type.Optional(Period),
  from: Type.Optional(DateOnly),
  to: Type.Optional(DateOnly),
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
      Type.Object(
        {
          id: KpiId,
          label: Type.String(),
          unit: StringEnum(KPI_UNITS, { title: 'KpiUnit' }),
          value: Nullable(Type.Number()),
          previous: Nullable(Type.Number()),
          change: Nullable(
            Type.Number({
              description: 'Relative change for counts and money, points (0.01 = 1 point) for rates',
            }),
          ),
          currency: Nullable(Type.String()),
          platformWide: Type.Boolean(),
        },
        { title: 'Kpi' },
      ),
    ),
    appointmentsByWeek: Type.Array(
      Type.Object(
        {
          start: DateOnly,
          end: DateOnly,
          completed: Count,
          cancelled: Count,
          noShow: Count,
          open: Count,
        },
        { title: 'WeekAppointments' },
      ),
    ),
    noShowTrend: Type.Array(
      Type.Object(
        {
          start: DateOnly,
          end: DateOnly,
          noShows: Count,
          finished: Count,
          rate: Nullable(Type.Number()),
        },
        { title: 'NoShowWeek' },
      ),
    ),
    newPatients: Type.Object(
      {
        unit: StringEnum(['week', 'month'], { title: 'BucketUnit' }),
        buckets: Type.Array(
          Type.Object({ start: DateOnly, end: DateOnly, count: Count }, { title: 'CountBucket' }),
        ),
      },
      { title: 'NewPatients' },
    ),
    visitReasons: Type.Object(
      {
        total: Count,
        other: Count,
        items: Type.Array(
          Type.Object(
            { reason: Type.String(), count: Count, share: Type.Number() },
            { title: 'VisitReasonShare' },
          ),
        ),
      },
      { title: 'VisitReasons' },
    ),
    speciesMix: Type.Object(
      {
        total: Count,
        items: Type.Array(
          Type.Object(
            { species: SpeciesSchema, count: Count, share: Type.Number() },
            { title: 'SpeciesShare' },
          ),
        ),
      },
      { title: 'SpeciesMix' },
    ),
    busiestTimes: Type.Object(
      {
        cells: Type.Array(
          Type.Object({ weekday: Weekday, hour: Type.Integer(), count: Count }, { title: 'BusyCell' }),
        ),
        byWeekday: Type.Array(Type.Object({ weekday: Weekday, count: Count }, { title: 'WeekdayCount' })),
        byHour: Type.Array(Type.Object({ hour: Type.Integer(), count: Count }, { title: 'HourCount' })),
      },
      { title: 'BusiestTimes' },
    ),
  },
  { title: 'AnalyticsDashboard' },
);

export const InsightsResponse = Type.Object(
  {
    clinicId: Nullable(Id),
    period: Period,
    generatedAt: DateTimeOut,
    writtenBy: WrittenBySchema,
    findings: Type.Array(
      Type.Object(
        {
          headline: Type.String(),
          text: Type.String(),
          figure: Type.String({ description: 'The KPI or chart id the finding rests on' }),
          tone: ToneSchema,
        },
        { title: 'AnalyticsFinding' },
      ),
    ),
    followUps: Type.Array(Type.String()),
  },
  { title: 'AnalyticsInsights' },
);
