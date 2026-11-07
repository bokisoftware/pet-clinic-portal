import './DashboardView.css';
import { newPatientsEmpty } from './DashboardView.helpers';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { usePhone } from '../../../../../lib/usePhone';
import { BarChart } from '../../../components/BarChart';
import { Heatmap } from '../../../components/Heatmap';
import { LineChart } from '../../../components/LineChart';
import { RankedBars } from '../../../components/RankedBars';
import { ChartCard } from '../../../components/ChartCard';
import {
  dayLabel,
  formatCount,
  hourLabel,
  monthLabel,
  monthTitle,
  percent,
  periodLabel,
  rangeLabel,
  wholePercent,
} from '../AnalyticsPage.helpers';
import { SPECIES_LABEL, WEEKDAYS } from '../AnalyticsPage.constants';
import { KpiTile } from '../KpiTile';
import type { Props, BusiestHour } from './DashboardView.types';
import { TILE_SKELETONS, CHART_SKELETONS } from './DashboardView.constants';

export function DashboardView({ dashboard, loading, error, stale, onRetry, highlight, insights }: Props) {
  const chartSkeletons = (
    <Box className="charts" aria-busy="true">
      {Array.from({ length: CHART_SKELETONS }, (_, index) => (
        <Paper key={index} variant="outlined" className="skeleton-chart">
          <Skeleton variant="text" width="40%" />
          <Skeleton variant="rounded" height={180} />
        </Paper>
      ))}
    </Box>
  );
  const tileSkeletons = (
    <Box className="tiles" data-testid="analytics-dashboard-loading" aria-busy="true">
      {Array.from({ length: TILE_SKELETONS }, (_, index) => (
        <Paper key={index} variant="outlined" className="skeleton-tile">
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" width="45%" height={36} />
          <Skeleton variant="text" width="70%" />
        </Paper>
      ))}
    </Box>
  );
  const phone = usePhone();
  const root = clsx('dashboard-view', phone && 'phone', stale && 'stale');
  if (loading || error || !dashboard)
    return (
      <Stack className={root}>
        {loading ? (
          tileSkeletons
        ) : (
          <ErrorState message="The dashboard could not be loaded." onRetry={onRetry} />
        )}
        {insights}
        {loading && chartSkeletons}
      </Stack>
    );

  const span = periodLabel(dashboard.period);
  const weeks = dashboard.appointmentsByWeek;
  const weekTotal = weeks.reduce((sum, week) => sum + week.completed + week.cancelled + week.noShow, 0);
  const noShows = dashboard.noShowTrend;
  const patients = dashboard.newPatients;
  const monthly = patients.unit === 'month';
  const reasons = dashboard.visitReasons;
  const reasonItems = [
    ...reasons.items.map((item) => ({
      key: item.reason,
      label: item.reason,
      count: item.count,
      share: item.share,
    })),
    ...(reasons.other > 0
      ? [{ key: 'other', label: 'Other reasons', count: reasons.other, share: reasons.other / reasons.total }]
      : []),
  ];
  const species = dashboard.speciesMix.items.map((item) => ({
    key: item.species,
    label: SPECIES_LABEL[item.species],
    count: item.count,
    share: item.share,
  }));
  const times = dashboard.busiestTimes;
  const hours = times.byHour.map((slot) => slot.hour);
  const firstHour = Math.min(...hours);
  const lastHour = Math.max(...hours);
  const hourColumns = hours.length
    ? Array.from({ length: lastHour - firstHour + 1 }, (_, index) => ({
        key: firstHour + index,
        label: hourLabel(firstHour + index),
      }))
    : [];
  const noShowRate = dashboard.kpis.find((kpi) => kpi.id === 'no_show_rate')?.value;
  const newPatientTotal = patients.buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const busiestHour = times.byHour.reduce<BusiestHour | null>(
    (top, slot) => (top === null || slot.count > top.count ? slot : top),
    null,
  );

  return (
    <Stack
      className={clsx('dashboard-view', phone && 'phone', stale && 'stale')}
      data-testid="analytics-dashboard"
    >
      <Box className="tiles" data-testid="analytics-kpis">
        {dashboard.kpis.map((kpi) => (
          <KpiTile key={kpi.id} kpi={kpi} periodLabel={span} highlighted={highlight === kpi.id} />
        ))}
      </Box>
      {insights}
      <Box className="charts">
        <ChartCard
          figure="appointments_by_week"
          title="Appointments per week"
          aside="By outcome, full weeks only"
          wide
          highlighted={highlight === 'appointments_by_week'}
          empty={weekTotal === 0 ? 'No appointments in this period.' : null}
          table={{
            columns: ['Week', 'Completed', 'No-show', 'Cancelled'],
            rows: weeks.map((week) => ({
              key: week.start,
              cells: [
                rangeLabel(week.start, week.end),
                String(week.completed),
                String(week.noShow),
                String(week.cancelled),
              ],
            })),
          }}
        >
          <BarChart
            stacked
            label="Appointments per week by outcome"
            testId="appointments-by-week-chart"
            categories={weeks.map((week) => dayLabel(week.start))}
            tooltipTitles={weeks.map((week) => rangeLabel(week.start, week.end))}
            series={[
              {
                key: 'completed',
                label: 'Completed',
                tone: 'primary',
                values: weeks.map((week) => week.completed),
              },
              { key: 'noShow', label: 'No-show', tone: 'accent', values: weeks.map((week) => week.noShow) },
              {
                key: 'cancelled',
                label: 'Cancelled',
                tone: 'faint',
                values: weeks.map((week) => week.cancelled),
              },
            ]}
            formatValue={formatCount}
          />
        </ChartCard>
        <ChartCard
          figure="no_show_trend"
          title="No-show rate"
          aside={
            noShowRate === null || noShowRate === undefined
              ? 'Per week'
              : `Per week, ${percent(noShowRate)} overall`
          }
          highlighted={highlight === 'no_show_trend'}
          empty={
            noShows.every((point) => point.rate === null) ? 'No finished appointments in this period.' : null
          }
          table={{
            columns: ['Week', 'No-show rate', 'No-shows', 'Finished'],
            rows: noShows.map((point) => ({
              key: point.start,
              cells: [
                rangeLabel(point.start, point.end),
                point.rate === null ? '–' : percent(point.rate),
                String(point.noShows),
                String(point.finished),
              ],
            })),
          }}
        >
          <LineChart
            label="No-show rate per week"
            testId="no-show-trend-chart"
            points={noShows.map((point) => ({
              label: dayLabel(point.start),
              title: rangeLabel(point.start, point.end),
              value: point.rate,
              detail: `${point.noShows} of ${point.finished} finished`,
            }))}
            formatValue={percent}
            formatTick={wholePercent}
          />
        </ChartCard>
        <ChartCard
          figure="new_patients_trend"
          title={monthly ? 'New patients per month' : 'New patients per week'}
          aside="Pets seen for the first time"
          highlighted={highlight === 'new_patients_trend'}
          empty={newPatientsEmpty(patients.buckets.length, newPatientTotal)}
          table={{
            columns: [monthly ? 'Month' : 'Week', 'New patients'],
            rows: patients.buckets.map((bucket) => ({
              key: bucket.start,
              cells: [
                monthly ? monthTitle(bucket.start) : rangeLabel(bucket.start, bucket.end),
                String(bucket.count),
              ],
            })),
          }}
        >
          <BarChart
            label={monthly ? 'New patients per month' : 'New patients per week'}
            testId="new-patients-chart"
            categories={patients.buckets.map((bucket) =>
              monthly ? monthLabel(bucket.start) : dayLabel(bucket.start),
            )}
            tooltipTitles={patients.buckets.map((bucket) =>
              monthly ? monthTitle(bucket.start) : rangeLabel(bucket.start, bucket.end),
            )}
            series={[
              {
                key: 'patients',
                label: 'New patients',
                tone: 'primary',
                values: patients.buckets.map((bucket) => bucket.count),
              },
            ]}
            formatValue={formatCount}
          />
        </ChartCard>
        <ChartCard
          figure="visit_reasons"
          title="Visit reasons"
          aside={`${formatCount(reasons.total)} visits in the last ${span}`}
          highlighted={highlight === 'visit_reasons'}
          empty={reasons.total === 0 ? 'No visits in this period.' : null}
          table={{
            columns: ['Reason', 'Visits', 'Share'],
            rows: reasonItems.map((reason) => ({
              key: reason.key,
              cells: [reason.label, String(reason.count), percent(reason.share)],
            })),
          }}
        >
          <RankedBars
            items={reasonItems}
            label="Visit reasons"
            testId="visit-reasons"
            formatShare={percent}
          />
        </ChartCard>
        <ChartCard
          figure="species_mix"
          title="Species"
          aside="Visits by species"
          highlighted={highlight === 'species_mix'}
          empty={species.length === 0 ? 'No visits in this period.' : null}
          table={{
            columns: ['Species', 'Visits', 'Share'],
            rows: species.map((share) => ({
              key: share.key,
              cells: [share.label, String(share.count), percent(share.share)],
            })),
          }}
        >
          <RankedBars items={species} label="Visits by species" testId="species-mix" formatShare={percent} />
        </ChartCard>
        <ChartCard
          figure="busiest_times"
          title="Busiest times"
          aside={
            busiestHour
              ? `Visits by weekday and hour, clinic time; busiest at ${hourLabel(busiestHour.hour)}:00`
              : 'Visits by weekday and hour, clinic time'
          }
          wide
          highlighted={highlight === 'busiest_times'}
          empty={hourColumns.length === 0 ? 'No visits in this period.' : null}
          table={{
            columns: ['Weekday', 'Visits'],
            rows: WEEKDAYS.map((day) => ({
              key: day.label,
              cells: [
                day.title,
                String(times.byWeekday.find((weekday) => weekday.weekday === day.key)?.count ?? 0),
              ],
            })),
          }}
        >
          <Heatmap
            label="Visits by weekday and hour"
            testId="busiest-times-heatmap"
            unit="visits"
            rows={WEEKDAYS}
            columns={hourColumns}
            cells={times.cells.map((cell) => ({ row: cell.weekday, column: cell.hour, count: cell.count }))}
          />
        </ChartCard>
      </Box>
    </Stack>
  );
}
