import './RevenueChart.css';
import { BarChart } from '@mui/x-charts/BarChart';
import { formatCalendar, formatCents, formatCentsShort } from '../../../../../lib/format';
import { useChartColors } from '../../../../../lib/useChartColors';
import { HEIGHT } from './RevenueChart.constants';
import type { Props } from './RevenueChart.types';

export function RevenueChart({ months, currency }: Props) {
  const colors = useChartColors();
  const money = (cents: number | null) => (cents === null ? null : formatCents(cents, currency));
  return (
    <div
      className="revenue-chart"
      role="img"
      aria-label="Issued and paid revenue per month"
      data-testid="revenue-chart"
    >
      <BarChart
        height={HEIGHT}
        skipAnimation
        borderRadius={4}
        grid={{ horizontal: true }}
        xAxis={[
          {
            scaleType: 'band',
            data: months.map((month) => month.month),
            categoryGapRatio: 0.35,
            valueFormatter: (month: string, context) =>
              formatCalendar(`${month}-01`, context.location === 'tooltip' ? 'longMonthYear' : 'month'),
          },
        ]}
        yAxis={[{ min: 0, width: 52, valueFormatter: (cents: number) => formatCentsShort(cents, currency) }]}
        series={[
          {
            id: 'issued',
            label: 'Issued',
            data: months.map((month) => month.issuedCents),
            color: colors.muted,
            valueFormatter: money,
          },
          {
            id: 'paid',
            label: 'Paid',
            data: months.map((month) => month.paidCents),
            color: colors.primary,
            valueFormatter: money,
          },
        ]}
      />
    </div>
  );
}
