import './WeightTrendChart.css';
import { useState } from 'react';
import Stack from '@mui/material/Stack';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { LineChart } from '@mui/x-charts/LineChart';
import { WeightRangeToggle } from '../../../../../components/pets/WeightRangeToggle';
import { DEFAULT_RANGE } from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import { rangeStart, withinRange } from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import type { WeightRange } from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import { formatInstant, formatKg } from '../../../../../utils/format';
import { useChartColors } from '../../../../../hooks/useChartColors';
import { trendSeries, weightAxis } from './WeightTrendChart.helpers';
import { TrendLegend } from './TrendLegend';
import { TrendSummary } from './TrendSummary';
import type { WeightTrendResponse } from '../../../../../api/generated';

const HEIGHT = 220;

export const DAYS_PER_MONTH = 30.4375;

export const VERDICT_LABEL = { stable: 'Stable', gaining: 'Gaining', losing: 'Losing' } as const;

export const MIN_AXIS_SHARE = 0.1;

export const AXIS_HEADROOM = 1.15;

export type Props = { trend: WeightTrendResponse };

export type TrendSeries = {
  times: number[];
  measured: (number | null)[];
  trendLine: (number | null)[];
  projection: (number | null)[];
  hasTrend: boolean;
  hasProjection: boolean;
  now: number | null;
};

export type TrendPartProps = { trend: WeightTrendResponse; plot: TrendSeries };

export type AxisRange = { min?: number; max?: number };

export function WeightTrendChart({ trend }: Props) {
  const colors = useChartColors();
  const [range, setRange] = useState<WeightRange>(DEFAULT_RANGE);
  const [now] = useState(() => Date.now());
  const history = withinRange(trend.history, (point) => Date.parse(point.measuredAt), rangeStart(range, now));
  const plot = trendSeries({ ...trend, history });
  const kg = (value: number | null) => (value === null ? null : formatKg(value));
  return (
    <Stack className="weight-trend-chart" data-testid="weight-trend-chart">
      <Stack direction="row" className="top">
        <TrendSummary trend={trend} />
        <WeightRangeToggle value={range} onChange={setRange} />
      </Stack>
      <div className="plot" role="img" aria-label="Weight history with trend and projection">
        <LineChart
          height={HEIGHT}
          skipAnimation
          hideLegend
          grid={{ horizontal: true }}
          xAxis={[
            {
              scaleType: 'time',
              data: plot.times.map((time) => new Date(time)),
              valueFormatter: (date: Date, context) =>
                formatInstant(
                  date.getTime(),
                  context.location === 'tooltip' ? 'weekdayDayMonth' : 'monthYear',
                ),
            },
          ]}
          yAxis={[{ ...weightAxis(plot), width: 52, valueFormatter: (value: number) => formatKg(value) }]}
          series={[
            {
              id: 'trend',
              label: 'Trend',
              data: plot.trendLine,
              color: colors.muted,
              curve: 'linear',
              connectNulls: true,
              showMark: false,
              valueFormatter: kg,
            },
            {
              id: 'projection',
              label: 'Next 90 days',
              data: plot.projection,
              color: colors.accent,
              curve: 'linear',
              connectNulls: true,
              showMark: false,
              valueFormatter: kg,
            },
            {
              id: 'measured',
              label: 'Measured',
              data: plot.measured,
              color: colors.primary,
              curve: 'linear',
              connectNulls: true,
              showMark: true,
              valueFormatter: kg,
            },
          ]}
        >
          {plot.now !== null && <ChartsReferenceLine x={new Date(plot.now)} />}
        </LineChart>
      </div>
      <TrendLegend trend={trend} plot={plot} />
    </Stack>
  );
}
