import './LineChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { CHART_HEIGHT, MARGIN, labelEvery, linePath, niceMax, ticks } from '../../charts/chartScale';
import { useElementWidth } from '../../charts/useElementWidth';

export type LinePoint = { label: string; title: string; value: number | null; detail?: string | undefined };

type Props = {
  points: LinePoint[];
  formatValue: (value: number) => string;
  formatTick?: ((value: number) => string) | undefined;
  label: string;
  testId: string;
};

function segments(points: { x: number; y: number | null }[]): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const point of points) {
    if (point.y === null) {
      if (current.length) out.push(current);
      current = [];
    } else current.push({ x: point.x, y: point.y });
  }
  if (current.length) out.push(current);
  return out;
}

export function LineChart({ points, formatValue, formatTick = formatValue, label, testId }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value ?? 0)));
  const step = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;
  const x = (index: number) => MARGIN.left + (points.length > 1 ? index * step : plotWidth / 2);
  const y = (value: number) => MARGIN.top + plotHeight - (value / max) * plotHeight;
  const every = labelEvery(points.length, plotWidth, 48);
  const hitWidth = Math.max(step, 1);
  const placed = points.map((p, index) => ({ x: x(index), y: p.value === null ? null : y(p.value) }));
  const lastIndex = points.reduce((last, p, index) => (p.value === null ? last : index), -1);
  const last = points[lastIndex];
  const before = points.slice(0, lastIndex).findLast((p) => p.value !== null);
  const endsFalling = before?.value != null && last?.value != null && before.value > last.value;

  return (
    <Stack className="line-chart" data-testid={testId}>
      <Box ref={ref} className="plot">
        {width > 0 && points.length > 0 && (
          <svg width={width} height={CHART_HEIGHT} role="img" aria-label={label}>
            {ticks(max).map((tick) => (
              <g key={tick}>
                <line className="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">
                  {formatTick(tick)}
                </text>
              </g>
            ))}
            <line className="axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(0)} y2={y(0)} />
            {segments(placed).map((segment) => (
              <path key={`${segment[0]?.x ?? 0}`} className="line" d={linePath(segment)} />
            ))}
            {placed.map((p, index) =>
              p.y === null ? null : (
                <circle
                  key={points[index]?.label ?? index}
                  className="dot"
                  cx={p.x}
                  cy={p.y}
                  r={points.length > 20 ? 2.5 : 4}
                />
              ),
            )}
            {last && last.value !== null && (
              <text
                className="end-label"
                x={x(lastIndex)}
                y={y(last.value) + (endsFalling ? 18 : -10)}
                textAnchor="end"
              >
                {formatValue(last.value)}
              </text>
            )}
            {points.map(
              (p, index) =>
                index % every === 0 && (
                  <text key={p.label} className="tick" x={x(index)} y={CHART_HEIGHT - 6} textAnchor="middle">
                    {p.label}
                  </text>
                ),
            )}
            {points.map((p, index) => (
              <Tooltip
                key={p.label}
                placement="top"
                title={
                  <Stack>
                    <Typography variant="caption" className="tooltip-value">
                      {p.value === null ? 'No data' : formatValue(p.value)}
                    </Typography>
                    <Typography variant="caption">{p.title}</Typography>
                    {p.detail && <Typography variant="caption">{p.detail}</Typography>}
                  </Stack>
                }
              >
                <rect
                  className="hit"
                  x={x(index) - hitWidth / 2}
                  y={MARGIN.top}
                  width={hitWidth}
                  height={plotHeight}
                />
              </Tooltip>
            ))}
          </svg>
        )}
      </Box>
    </Stack>
  );
}
