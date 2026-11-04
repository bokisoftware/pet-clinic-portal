import './DashboardView.css';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import type { AnalyticsDashboard } from '../../../../../api/generated/portal';
import { ErrorState } from '../../../../../components/ErrorState';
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
  SPECIES_LABEL,
  WEEKDAYS,
  wholePercent,
} from '../dashboardFormat';
import { KpiTile } from '../KpiTile';

type Props = {
  dashboard: AnalyticsDashboard | undefined;
  loading: boolean;
  error: boolean;
  stale: boolean;
  onRetry: () => void;
  highlight: string | null;
  insights: ReactNode;
};

const TILE_SKELETONS = 7;
const CHART_SKELETONS = 4;

function TileSkeletons() {
  return (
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
}

function ChartSkeletons() {
  return (
    <Box className="charts" aria-busy="true">
      {Array.from({ length: CHART_SKELETONS }, (_, index) => (
        <Paper key={index} variant="outlined" className="skeleton-chart">
          <Skeleton variant="text" width="40%" />
          <Skeleton variant="rounded" height={180} />
        </Paper>
      ))}
    </Box>
  );
}

export function DashboardView({ dashboard, loading, error, stale, onRetry, highlight, insights }: Props) {
  const phone = usePhone();
  const root = clsx('dashboard-view', phone && 'phone', stale && 'stale');
  if (loading || error || !dashboard)
    return (
      <Stack className={root}>
        {loading ? (
          <TileSkeletons />
        ) : (
          <ErrorState message="The dashboard could not be loaded." onRetry={onRetry} />
        )}
        {insights}
        {loading && <ChartSkeletons />}
      </Stack>
    );

  const span = periodLabel(dashboard.period);
  const weeks = dashboard.appointmentsByWeek;
  const weekTotal = weeks.reduce((sum, w) => sum + w.completed + w.cancelled + w.noShow, 0);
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
    label: SPECIES_LABEL[item.species] ?? item.species,
    count: item.count,
    share: item.share,
  }));
  const times = dashboard.busiestTimes;
  const hours = times.byHour.map((h) => h.hour);
  const firstHour = Math.min(...hours);
  const lastHour = Math.max(...hours);
  const hourColumns = hours.length
    ? Array.from({ length: lastHour - firstHour + 1 }, (_, index) => ({
        key: firstHour + index,
        label: hourLabel(firstHour + index),
      }))
    : [];
  const noShowRate = dashboard.kpis.find((kpi) => kpi.id === 'no_show_rate')?.value;
  const newPatientTotal = patients.buckets.reduce((sum, b) => sum + b.count, 0);
  const busiestHour = times.byHour.reduce<{ hour: number; count: number } | null>(
    (top, h) => (top === null || h.count > top.count ? h : top),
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
            rows: weeks.map((w) => ({
              key: w.start,
              cells: [rangeLabel(w.start, w.end), String(w.completed), String(w.noShow), String(w.cancelled)],
            })),
          }}
        >
          <BarChart
            stacked
            label="Appointments per week by outcome"
            testId="appointments-by-week-chart"
            categories={weeks.map((w) => dayLabel(w.start))}
            tooltipTitles={weeks.map((w) => rangeLabel(w.start, w.end))}
            series={[
              {
                key: 'completed',
                label: 'Completed',
                tone: 'primary',
                values: weeks.map((w) => w.completed),
              },
              { key: 'noShow', label: 'No-show', tone: 'accent', values: weeks.map((w) => w.noShow) },
              { key: 'cancelled', label: 'Cancelled', tone: 'faint', values: weeks.map((w) => w.cancelled) },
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
          empty={noShows.every((p) => p.rate === null) ? 'No finished appointments in this period.' : null}
          table={{
            columns: ['Week', 'No-show rate', 'No-shows', 'Finished'],
            rows: noShows.map((p) => ({
              key: p.start,
              cells: [
                rangeLabel(p.start, p.end),
                p.rate === null ? '–' : percent(p.rate),
                String(p.noShows),
                String(p.finished),
              ],
            })),
          }}
        >
          <LineChart
            label="No-show rate per week"
            testId="no-show-trend-chart"
            points={noShows.map((p) => ({
              label: dayLabel(p.start),
              title: rangeLabel(p.start, p.end),
              value: p.rate,
              detail: `${p.noShows} of ${p.finished} finished`,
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
          empty={
            patients.buckets.length === 0
              ? 'No full month in this period.'
              : newPatientTotal === 0
                ? 'No new patients in this period.'
                : null
          }
          table={{
            columns: [monthly ? 'Month' : 'Week', 'New patients'],
            rows: patients.buckets.map((b) => ({
              key: b.start,
              cells: [monthly ? monthTitle(b.start) : rangeLabel(b.start, b.end), String(b.count)],
            })),
          }}
        >
          <BarChart
            label={monthly ? 'New patients per month' : 'New patients per week'}
            testId="new-patients-chart"
            categories={patients.buckets.map((b) => (monthly ? monthLabel(b.start) : dayLabel(b.start)))}
            tooltipTitles={patients.buckets.map((b) =>
              monthly ? monthTitle(b.start) : rangeLabel(b.start, b.end),
            )}
            series={[
              {
                key: 'patients',
                label: 'New patients',
                tone: 'primary',
                values: patients.buckets.map((b) => b.count),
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
            rows: reasonItems.map((r) => ({
              key: r.key,
              cells: [r.label, String(r.count), percent(r.share)],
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
            rows: species.map((s) => ({ key: s.key, cells: [s.label, String(s.count), percent(s.share)] })),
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
              cells: [day.title, String(times.byWeekday.find((d) => d.weekday === day.key)?.count ?? 0)],
            })),
          }}
        >
          <Heatmap
            label="Visits by weekday and hour"
            testId="busiest-times-heatmap"
            unit="visits"
            rows={WEEKDAYS}
            columns={hourColumns}
            cells={times.cells.map((c) => ({ row: c.weekday, column: c.hour, count: c.count }))}
          />
        </ChartCard>
      </Box>
    </Stack>
  );
}
