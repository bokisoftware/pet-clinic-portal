import './BarChart.css';
import { BarChart as XBarChart } from '@mui/x-charts/BarChart';
import { CHART_HEIGHT } from '../../../../lib/charts';
import { useChartColors } from '../../../../lib/useChartColors';
import type { Props } from './BarChart.types';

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
  const colors = useChartColors();
  return (
    <div className="bar-chart" role="img" aria-label={label} data-testid={testId}>
      <XBarChart
        height={CHART_HEIGHT}
        skipAnimation
        hideLegend={series.length < 2}
        borderRadius={4}
        grid={{ horizontal: true }}
        xAxis={[
          {
            scaleType: 'band',
            data: categories.map((_category, index) => index),
            categoryGapRatio: 0.35,
            valueFormatter: (index: number, context) =>
              (context.location === 'tooltip' ? tooltipTitles?.[index] : undefined) ??
              categories[index] ??
              '',
          },
        ]}
        yAxis={[{ min: 0, width: 48, valueFormatter: (value: number) => formatTick(value) }]}
        series={series.map((line) => ({
          id: line.key,
          label: line.label,
          data: line.values,
          color: colors[line.tone],
          ...(stacked ? { stack: 'all' } : {}),
          valueFormatter: (value: number | null) => (value === null ? null : formatValue(value)),
        }))}
      />
    </div>
  );
}
