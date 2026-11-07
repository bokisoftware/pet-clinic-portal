import './BarChart.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { CHART_HEIGHT, MARGIN, labelEvery, niceMax, ticks } from '../../../../lib/chartScale';
import { useElementWidth } from '../../../../lib/useElementWidth';
import { ChartLegend } from '../ChartLegend';
import type { Props } from './BarChart.types';
import { STACK_GAP } from './BarChart.constants';
import { topRounded } from './BarChart.helpers';

export function BarChart({
  categories,
  series,
  formatValue,
  formatTick = formatValue,
  tooltipTitles,
  label,
  testId,
  stacked = false,
}: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const totals = categories.map((_, index) =>
    series.reduce((sum, line) => sum + (line.values[index] ?? 0), 0),
  );
  const integer = series.every((line) =>
    line.values.every((value) => value === null || Number.isInteger(value)),
  );
  const max = niceMax(
    Math.max(0, ...(stacked ? totals : series.flatMap((line) => line.values.map((value) => value ?? 0)))),
    integer,
  );
  const band = categories.length ? plotWidth / categories.length : 0;
  const groupWidth = Math.min(band * 0.72, stacked ? 24 : 56);
  const barWidth = series.length ? Math.max(2, (groupWidth - (series.length - 1) * 2) / series.length) : 0;
  const every = labelEvery(categories.length, plotWidth, 52);
  const y = (value: number) => MARGIN.top + plotHeight - (value / max) * plotHeight;

  return (
    <Stack className="bar-chart" data-testid={testId}>
      {series.length > 1 && (
        <ChartLegend
          items={series.map((line) => ({
            label: line.label,
            swatch: line.tone === 'primary' ? '' : line.tone,
          }))}
        />
      )}
      <Box ref={ref} className="plot">
        {width > 0 && (
          <svg width={width} height={CHART_HEIGHT} role="img" aria-label={label}>
            {ticks(max, integer).map((tick) => (
              <g key={tick}>
                <line className="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                <text className="tick" x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">
                  {formatTick(tick)}
                </text>
              </g>
            ))}
            {categories.map((category, index) => {
              const x0 = MARGIN.left + index * band + (band - groupWidth) / 2;
              const top = stacked ? series.findLastIndex((line) => (line.values[index] ?? 0) > 0) : -1;
              let base = 0;
              return (
                <g key={category}>
                  {stacked &&
                    series.map((line, seriesIndex) => {
                      const value = line.values[index] ?? 0;
                      if (value <= 0) return null;
                      const bottom = y(base) - (base > 0 ? STACK_GAP : 0);
                      base += value;
                      const height = Math.max(1, bottom - y(base));
                      return seriesIndex === top ? (
                        <path
                          key={line.key}
                          className={clsx('bar', line.tone)}
                          d={topRounded({ x: x0, y: bottom - height, width: groupWidth, height }, 4)}
                        />
                      ) : (
                        <rect
                          key={line.key}
                          className={clsx('bar', line.tone)}
                          x={x0}
                          y={bottom - height}
                          width={groupWidth}
                          height={height}
                        />
                      );
                    })}
                  {!stacked &&
                    series.map((line, seriesIndex) => {
                      const value = line.values[index];
                      if (value === null || value === undefined || value <= 0) return null;
                      return (
                        <rect
                          key={line.key}
                          className={clsx('bar', line.tone)}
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
                        {series.map((line) => (
                          <Typography key={line.key} variant="caption">
                            {series.length > 1 ? `${line.label}: ` : ''}
                            {line.values[index] === null || line.values[index] === undefined
                              ? 'no data'
                              : formatValue(line.values[index] ?? 0)}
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
