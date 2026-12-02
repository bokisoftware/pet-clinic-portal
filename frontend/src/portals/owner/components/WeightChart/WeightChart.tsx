import './WeightChart.css';
import { useState } from 'react';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { LineChart } from '@mui/x-charts/LineChart';
import { WeightRangeToggle } from '../../../../components/pets/WeightRangeToggle';
import { DEFAULT_RANGE } from '../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import { rangeStart, withinRange } from '../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import type { WeightRange } from '../../../../components/pets/WeightRangeToggle/WeightRangeToggle';
import { formatInstant } from '../../../../utils/format';
import { useChartColors } from '../../../../hooks/useChartColors';
import { formatKg } from '../../lib/weights';
import type { WeightPoint } from '../../lib/weights';
import { formatDayMonth } from '../../lib/dates';
import { formatKgChange } from '../../lib/weights';

const HEIGHT = 200;

function changeSince(latest: WeightPoint | undefined, previous: WeightPoint | undefined): string {
  if (!latest || !previous) return '';
  return `${formatKgChange(latest.kg - previous.kg)} since ${formatDayMonth(previous.at)}`;
}

export type Props = { points: WeightPoint[] };

export function WeightChart({ points: all }: Props) {
  const colors = useChartColors();
  const [range, setRange] = useState<WeightRange>(DEFAULT_RANGE);
  const [now] = useState(() => Date.now());
  const points = withinRange(all, (point) => Date.parse(point.at), rangeStart(range, now));
  const latest = all.at(-1);
  return (
    <Stack className="weight-chart" data-testid="weight-chart">
      <Stack direction="row" className="summary">
        <Typography variant="h5" component="p" className="value" data-testid="weight-latest">
          {latest ? formatKg(latest.kg) : ''}
        </Typography>
        <Typography variant="body2" className="muted">
          {changeSince(latest, all.at(-2))}
        </Typography>
        <WeightRangeToggle value={range} onChange={setRange} />
      </Stack>
      <div className="plot" role="img" aria-label="Weight over time">
        <LineChart
          height={HEIGHT}
          skipAnimation
          hideLegend
          grid={{ horizontal: true }}
          xAxis={[
            {
              scaleType: 'time',
              data: points.map((point) => new Date(point.at)),
              valueFormatter: (date: Date, context) =>
                formatInstant(
                  date.getTime(),
                  context.location === 'tooltip' ? 'weekdayDayMonth' : 'monthYear',
                ),
            },
          ]}
          yAxis={[{ width: 48, valueFormatter: (kg: number) => formatKg(kg) }]}
          series={[
            {
              id: 'weight',
              label: 'Weight',
              data: points.map((point) => point.kg),
              color: colors.primary,
              curve: 'linear',
              area: true,
              showMark: true,
              valueFormatter: (kg: number | null) => (kg === null ? null : formatKg(kg)),
            },
          ]}
        />
      </div>
    </Stack>
  );
}
