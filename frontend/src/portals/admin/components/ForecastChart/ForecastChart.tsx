import './ForecastChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { CHART_HEIGHT, MARGIN, labelEvery, linePath, niceMax, ticks } from '../../charts/chartScale';
import { useElementWidth } from '../../charts/useElementWidth';
import { ChartLegend } from '../ChartLegend';

export type ActualPoint = { date: string; count: number };
export type ForecastPoint = { date: string; expected: number; lower: number; upper: number };

type Props = { actuals: ActualPoint[]; forecast: ForecastPoint[]; testId: string };

const DAY_FORMAT = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const LONG_FORMAT = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function dayLabel(date: string, format = DAY_FORMAT): string {
  return format.format(new Date(`${date}T00:00:00Z`));
}

function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}

export function ForecastChart({ actuals, forecast, testId }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const dates = [...actuals.map((a) => a.date), ...forecast.map((f) => f.date)];
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const max = niceMax(Math.max(0, ...actuals.map((a) => a.count), ...forecast.map((f) => f.upper)));
  const step = dates.length > 1 ? plotWidth / (dates.length - 1) : 0;
  const x = (index: number) => MARGIN.left + index * step;
  const y = (value: number) => MARGIN.top + plotHeight - (value / max) * plotHeight;
  const offset = actuals.length;
  const every = labelEvery(dates.length, plotWidth, 56);
  const lastActual = actuals[actuals.length - 1];

  const actualPath = linePath(actuals.map((a, i) => ({ x: x(i), y: y(a.count) })));
  const forecastPath = linePath([
    ...(lastActual ? [{ x: x(offset - 1), y: y(lastActual.count) }] : []),
    ...forecast.map((f, i) => ({ x: x(offset + i), y: y(f.expected) })),
  ]);
  const bandPath = forecast.length
    ? `${linePath(forecast.map((f, i) => ({ x: x(offset + i), y: y(f.upper) })))} ${forecast
        .map((f, i) => ({ x: x(offset + i), y: y(f.lower) }))
        .reverse()
        .map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ')} Z`
    : '';

  return (
    <Stack className="forecast-chart" data-testid={testId}>
      <ChartLegend
        items={[
          { label: 'Actual', swatch: 'line' },
          { label: 'Forecast', swatch: 'dashed' },
          { label: '80% range', swatch: 'band' },
        ]}
      />
      <Box ref={ref} className="plot">
        {width > 0 && dates.length > 1 && (
          <svg width={width} height={CHART_HEIGHT} role="img" aria-label="Appointments per day with forecast">
            {ticks(max).map((tick) => (
              <g key={tick}>
                <line className="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">
                  {round(tick)}
                </text>
              </g>
            ))}
            {bandPath && <path className="band" d={bandPath} />}
            {forecast.length > 0 && (
              <g>
                <line className="today" x1={x(offset - 0.5)} x2={x(offset - 0.5)} y1={MARGIN.top} y2={y(0)} />
                <text className="tick" x={x(offset - 0.5) + 4} y={MARGIN.top + 10}>
                  Today
                </text>
              </g>
            )}
            <path className="actual" d={actualPath} />
            <path className="expected" d={forecastPath} />
            {dates.map(
              (date, index) =>
                index % every === 0 && (
                  <text key={date} className="tick" x={x(index)} y={CHART_HEIGHT - 6} textAnchor="middle">
                    {dayLabel(date)}
                  </text>
                ),
            )}
            {dates.map((date, index) => {
              const actual = index < offset ? actuals[index] : undefined;
              const predicted = index >= offset ? forecast[index - offset] : undefined;
              return (
                <Tooltip
                  key={date}
                  placement="top"
                  title={
                    <Stack>
                      <Typography variant="caption">{dayLabel(date, LONG_FORMAT)}</Typography>
                      <Typography variant="caption">
                        {actual
                          ? `${actual.count} appointments`
                          : predicted
                            ? `Expected ${round(predicted.expected)} (${round(predicted.lower)}–${round(predicted.upper)})`
                            : ''}
                      </Typography>
                    </Stack>
                  }
                >
                  <rect
                    className="hit"
                    x={x(index) - step / 2}
                    y={MARGIN.top}
                    width={Math.max(step, 1)}
                    height={plotHeight}
                  />
                </Tooltip>
              );
            })}
            <line className="axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(0)} y2={y(0)} />
          </svg>
        )}
      </Box>
    </Stack>
  );
}
