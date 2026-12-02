import './LineChart.css';
import { LineChart as XLineChart } from '@mui/x-charts/LineChart';
import { CHART_HEIGHT } from '../../lib/charts';
import { useChartColors } from '../../../../hooks/useChartColors';

type LinePoint = { label: string; title: string; value: number | null; detail?: string | undefined };

export type Props = {
  points: LinePoint[];
  formatValue: (value: number) => string;
  formatTick?: ((value: number) => string) | undefined;
  label: string;
  testId: string;
};

export function LineChart({ points, formatValue, formatTick = formatValue, label, testId }: Props) {
  const colors = useChartColors();
  return (
    <div className="line-chart" role="img" aria-label={label} data-testid={testId}>
      <XLineChart
        height={CHART_HEIGHT}
        skipAnimation
        hideLegend
        grid={{ horizontal: true }}
        xAxis={[
          {
            scaleType: 'point',
            data: points.map((_point, index) => index),
            valueFormatter: (index: number, context) =>
              (context.location === 'tooltip' ? points[index]?.title : points[index]?.label) ?? '',
          },
        ]}
        yAxis={[{ min: 0, width: 48, valueFormatter: (value: number) => formatTick(value) }]}
        series={[
          {
            id: 'value',
            label,
            data: points.map((point) => point.value),
            color: colors.primary,
            curve: 'linear',
            showMark: true,
            valueFormatter: (value: number | null, { dataIndex }) => {
              if (value === null) return null;
              const detail = points[dataIndex]?.detail;
              return detail ? `${formatValue(value)} (${detail})` : formatValue(value);
            },
          },
        ]}
      />
    </div>
  );
}
