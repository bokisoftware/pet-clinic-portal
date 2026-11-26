import './WeightChart.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { LineChart } from '@mui/x-charts/LineChart';
import { formatInstant } from '../../../../lib/format';
import { useChartColors } from '../../../../lib/useChartColors';
import { formatKg } from '../../lib/weights';
import { HEIGHT } from './WeightChart.constants';
import { changeSince } from './WeightChart.helpers';
import type { Props } from './WeightChart.types';

export function WeightChart({ points }: Props) {
  const colors = useChartColors();
  const latest = points.at(-1);
  return (
    <Stack className="weight-chart" data-testid="weight-chart">
      <Stack direction="row" className="summary">
        <Typography variant="h5" component="p" className="value" data-testid="weight-latest">
          {latest ? formatKg(latest.kg) : ''}
        </Typography>
        <Typography variant="body2" className="muted">
          {changeSince(latest, points.at(-2))}
        </Typography>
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
