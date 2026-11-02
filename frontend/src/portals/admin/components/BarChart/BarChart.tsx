import './BarChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { CHART_HEIGHT, MARGIN, labelEvery, niceMax, ticks } from '../../charts/chartScale';
import { useElementWidth } from '../../charts/useElementWidth';
import { ChartLegend } from '../ChartLegend';

export type BarSeries = { key: string; label: string; tone: 'primary' | 'muted'; values: (number | null)[] };

type Props = {
  categories: string[];
  series: BarSeries[];
  formatValue: (value: number) => string;
  formatTick?: ((value: number) => string) | undefined;
  tooltipTitles?: string[] | undefined;
  label: string;
  testId: string;
};

export function BarChart({
  categories,
  series,
  formatValue,
  formatTick = formatValue,
  tooltipTitles,
  label,
  testId,
}: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0))));
  const band = categories.length ? plotWidth / categories.length : 0;
  const groupWidth = Math.min(band * 0.72, 56);
  const barWidth = series.length ? Math.max(2, (groupWidth - (series.length - 1) * 2) / series.length) : 0;
  const every = labelEvery(categories.length, plotWidth, 36);
  const y = (value: number) => MARGIN.top + plotHeight - (value / max) * plotHeight;

  return (
    <Stack className="bar-chart" data-testid={testId}>
      {series.length > 1 && (
        <ChartLegend
          items={series.map((s) => ({ label: s.label, swatch: s.tone === 'muted' ? 'muted' : '' }))}
        />
      )}
      <Box ref={ref} className="plot">
        {width > 0 && (
          <svg width={width} height={CHART_HEIGHT} role="img" aria-label={label}>
            {ticks(max).map((tick) => (
              <g key={tick}>
                <line className="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">
                  {formatTick(tick)}
                </text>
              </g>
            ))}
            {categories.map((category, index) => {
              const x0 = MARGIN.left + index * band + (band - groupWidth) / 2;
              return (
                <g key={category}>
                  {series.map((s, seriesIndex) => {
                    const value = s.values[index];
                    if (value === null || value === undefined || value <= 0) return null;
                    return (
                      <rect
                        key={s.key}
                        className={clsx('bar', s.tone)}
                        x={x0 + seriesIndex * (barWidth + 2)}
                        y={y(value)}
                        width={barWidth}
                        height={Math.max(1, y(0) - y(value))}
                        rx={Math.min(3, barWidth / 2)}
                      />
                    );
                  })}
                  {index % every === 0 && (
                    <text
                      className="tick"
                      x={MARGIN.left + index * band + band / 2}
                      y={CHART_HEIGHT - 6}
                      textAnchor="middle"
                    >
                      {category}
                    </text>
                  )}
                  <Tooltip
                    placement="top"
                    title={
                      <Stack>
                        <Typography variant="caption">{tooltipTitles?.[index] ?? category}</Typography>
                        {series.map((s) => (
                          <Typography key={s.key} variant="caption">
                            {series.length > 1 ? `${s.label}: ` : ''}
                            {s.values[index] === null || s.values[index] === undefined
                              ? 'no data'
                              : formatValue(s.values[index] ?? 0)}
                          </Typography>
                        ))}
                      </Stack>
                    }
                  >
                    <rect
                      className="hit"
                      x={MARGIN.left + index * band}
                      y={MARGIN.top}
                      width={band}
                      height={plotHeight}
                    />
                  </Tooltip>
                </g>
              );
            })}
            <line className="axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(0)} y2={y(0)} />
          </svg>
        )}
      </Box>
    </Stack>
  );
}
