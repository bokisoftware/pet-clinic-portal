import './NoShowChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { LineChart } from '../../../../components/LineChart';
import { dayLabel, percent, rangeLabel, wholePercent } from '../../AnalyticsPage.helpers';
import { noShowAside } from '../DashboardView.helpers';

import type { ChartProps } from '../DashboardView.types';

export function NoShowChart({ dashboard, highlighted }: ChartProps) {
  const points = dashboard.noShowTrend;
  return (
    <div className="no-show-chart">
      <ChartCard
        figure="no_show_trend"
        title="No-show rate"
        aside={noShowAside(dashboard.kpis)}
        highlighted={highlighted}
        empty={
          points.every((point) => point.rate === null) ? 'No finished appointments in this period.' : null
        }
        table={{
          columns: ['Week', 'No-show rate', 'No-shows', 'Finished'],
          rows: points.map((point) => ({
            key: point.start,
            cells: [
              rangeLabel(point.start, point.end),
              point.rate === null ? '–' : percent(point.rate),
              String(point.noShows),
              String(point.finished),
            ],
          })),
        }}
      >
        <LineChart
          label="No-show rate per week"
          testId="no-show-trend-chart"
          points={points.map((point) => ({
            label: dayLabel(point.start),
            title: rangeLabel(point.start, point.end),
            value: point.rate,
            detail: `${point.noShows} of ${point.finished} finished`,
          }))}
          formatValue={percent}
          formatTick={wholePercent}
        />
      </ChartCard>
    </div>
  );
}
