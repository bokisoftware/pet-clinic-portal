import './NewPatientsChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { BarChart } from '../../../../components/BarChart';
import { dayLabel, monthLabel, monthTitle, rangeLabel } from '../../AnalyticsPage.helpers';
import { formatCount } from '../../../../../../lib/format';
import { newPatientsEmpty } from '../DashboardView.helpers';

import type { ChartProps } from '../DashboardView.types';

export function NewPatientsChart({ dashboard, highlighted }: ChartProps) {
  const { buckets, unit } = dashboard.newPatients;
  const monthly = unit === 'month';
  const title = monthly ? 'New patients per month' : 'New patients per week';
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const bucketTitle = (bucket: (typeof buckets)[number]) =>
    monthly ? monthTitle(bucket.start) : rangeLabel(bucket.start, bucket.end);
  return (
    <div className="new-patients-chart">
      <ChartCard
        figure="new_patients_trend"
        title={title}
        aside="Pets seen for the first time"
        highlighted={highlighted}
        empty={newPatientsEmpty(buckets.length, total)}
        table={{
          columns: [monthly ? 'Month' : 'Week', 'New patients'],
          rows: buckets.map((bucket) => ({
            key: bucket.start,
            cells: [bucketTitle(bucket), String(bucket.count)],
          })),
        }}
      >
        <BarChart
          label={title}
          testId="new-patients-chart"
          categories={buckets.map((bucket) => (monthly ? monthLabel(bucket.start) : dayLabel(bucket.start)))}
          tooltipTitles={buckets.map(bucketTitle)}
          series={[
            {
              key: 'patients',
              label: 'New patients',
              tone: 'primary',
              values: buckets.map((bucket) => bucket.count),
            },
          ]}
          formatValue={formatCount}
        />
      </ChartCard>
    </div>
  );
}
