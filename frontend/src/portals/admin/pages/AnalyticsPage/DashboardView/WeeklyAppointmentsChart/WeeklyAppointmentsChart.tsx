import './WeeklyAppointmentsChart.css';
import { ChartCard } from '../../../../components/ChartCard';
import { BarChart } from '../../../../components/BarChart';
import { dayLabel, rangeLabel } from '../../AnalyticsPage.helpers';
import { formatCount } from '../../../../../../lib/format';

import type { ChartProps } from '../DashboardView.types';

export function WeeklyAppointmentsChart({ dashboard, highlighted }: ChartProps) {
  const weeks = dashboard.appointmentsByWeek;
  const total = weeks.reduce((sum, week) => sum + week.completed + week.cancelled + week.noShow, 0);
  return (
    <div className="weekly-appointments-chart">
      <ChartCard
        figure="appointments_by_week"
        title="Appointments per week"
        aside="By outcome, full weeks only"
        wide
        highlighted={highlighted}
        empty={total === 0 ? 'No appointments in this period.' : null}
        table={{
          columns: ['Week', 'Completed', 'No-show', 'Cancelled'],
          rows: weeks.map((week) => ({
            key: week.start,
            cells: [
              rangeLabel(week.start, week.end),
              String(week.completed),
              String(week.noShow),
              String(week.cancelled),
            ],
          })),
        }}
      >
        <BarChart
          stacked
          label="Appointments per week by outcome"
          testId="appointments-by-week-chart"
          categories={weeks.map((week) => dayLabel(week.start))}
          tooltipTitles={weeks.map((week) => rangeLabel(week.start, week.end))}
          series={[
            {
              key: 'completed',
              label: 'Completed',
              tone: 'primary',
              values: weeks.map((week) => week.completed),
            },
            { key: 'noShow', label: 'No-show', tone: 'accent', values: weeks.map((week) => week.noShow) },
            {
              key: 'cancelled',
              label: 'Cancelled',
              tone: 'faint',
              values: weeks.map((week) => week.cancelled),
            },
          ]}
          formatValue={formatCount}
        />
      </ChartCard>
    </div>
  );
}
