import './WeightTrendChart.css';
import { useState } from 'react';
import Stack from '@mui/material/Stack';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { LineChart } from '@mui/x-charts/LineChart';
import { WeightRangeToggle } from '../../../../../components/pets/WeightRangeToggle';
import { DEFAULT_RANGE } from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle.constants';
import {
  rangeStart,
  withinRange,
} from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle.helpers';
import type { WeightRange } from '../../../../../components/pets/WeightRangeToggle/WeightRangeToggle.types';
import { formatInstant, formatKg } from '../../../../../lib/format';
import { useChartColors } from '../../../../../lib/useChartColors';
import { HEIGHT } from './WeightTrendChart.constants';
import { trendSeries, weightAxis } from './WeightTrendChart.helpers';
import type { Props } from './WeightTrendChart.types';
import { TrendLegend } from './TrendLegend';
import { TrendSummary } from './TrendSummary';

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
