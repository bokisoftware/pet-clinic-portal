import './BusiestTimesChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { Heatmap } from '../../../../components/Heatmap';
import { WEEKDAYS } from '../../AnalyticsPage.constants';
import { busiestTimesAside, hourColumns } from '../DashboardView.helpers';

import type { ChartProps } from '../DashboardView.types';

export function BusiestTimesChart({ dashboard, highlighted }: ChartProps) {
  const times = dashboard.busiestTimes;
  const columns = hourColumns(times.byHour);
  return (
    <div className="busiest-times-chart">
      <ChartCard
        figure="busiest_times"
        title="Busiest times"
        aside={busiestTimesAside(times.byHour)}
        wide
        highlighted={highlighted}
        empty={columns.length === 0 ? 'No visits in this period.' : null}
        table={{
          columns: ['Weekday', 'Visits'],
          rows: WEEKDAYS.map((day) => ({
            key: day.label,
            cells: [
              day.title,
              String(times.byWeekday.find((weekday) => weekday.weekday === day.key)?.count ?? 0),
            ],
          })),
        }}
      >
        <Heatmap
          label="Visits by weekday and hour"
          testId="busiest-times-heatmap"
          unit="visits"
          rows={WEEKDAYS}
          columns={columns}
          cells={times.cells.map((cell) => ({ row: cell.weekday, column: cell.hour, count: cell.count }))}
        />
      </ChartCard>
    </div>
  );
}
