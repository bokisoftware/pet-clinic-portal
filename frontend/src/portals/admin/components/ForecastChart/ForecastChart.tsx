import './ForecastChart.css';
import { LineChart as XLineChart } from '@mui/x-charts/LineChart';
import { CHART_HEIGHT } from '../../../../lib/charts';
import { formatCalendar, formatNumber } from '../../../../lib/format';
import { useChartColors } from '../../../../lib/useChartColors';
import type { Props } from './ForecastChart.types';

export function ForecastChart({ actuals, forecast, testId }: Props) {
  const colors = useChartColors();
  const dates = [...actuals.map((actual) => actual.date), ...forecast.map((expected) => expected.date)];
  const before = actuals.map(() => null);
  const lastActual = actuals.at(-1);
  const joined = (values: number[]) => [...before.slice(0, -1), lastActual?.count ?? null, ...values];
  const whole = (value: number | null) => (value === null ? null : formatNumber(Math.round(value)));
  return (
    <div
      className="forecast-chart"
      role="img"
      aria-label="Appointments per day: the last weeks and the forecast"
      data-testid={testId}
    >
      <XLineChart
        height={CHART_HEIGHT}
        skipAnimation
        grid={{ horizontal: true }}
        xAxis={[
          {
            scaleType: 'point',
            data: dates,
            valueFormatter: (date: string, context) =>
              formatCalendar(date, context.location === 'tooltip' ? 'weekdayDayMonth' : 'dayMonth'),
          },
        ]}
        yAxis={[{ min: 0, width: 40 }]}
        series={[
          {
            id: 'actual',
            label: 'Booked',
            data: [...actuals.map((actual) => actual.count), ...forecast.map(() => null)],
            color: colors.primary,
            curve: 'linear',
            showMark: false,
            valueFormatter: whole,
          },
          {
            id: 'expected',
            label: 'Expected',
            data: joined(forecast.map((expected) => expected.expected)),
            color: colors.accent,
            curve: 'linear',
            showMark: false,
            valueFormatter: whole,
          },
          {
            id: 'upper',
            label: 'At most',
            data: joined(forecast.map((expected) => expected.upper)),
            color: colors.muted,
            curve: 'linear',
            showMark: false,
            valueFormatter: whole,
          },
          {
            id: 'lower',
            label: 'At least',
            data: joined(forecast.map((expected) => expected.lower)),
            color: colors.muted,
            curve: 'linear',
            showMark: false,
            valueFormatter: whole,
          },
        ]}
      />
    </div>
  );
}
