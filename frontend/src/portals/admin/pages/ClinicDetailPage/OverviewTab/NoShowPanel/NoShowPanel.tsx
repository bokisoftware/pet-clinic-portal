import './NoShowPanel.css';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { periodDates } from '../../../../../../components/ui/PeriodPicker/PeriodPicker.helpers';
import { getClinicNoShowStatsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';

function percent(rate: number): string {
  return `${(Math.round(rate * 1000) / 10).toFixed(1)}%`;
}

export type Props = { clinicId: string };

export function NoShowPanel({ clinicId }: Props) {
  const [params] = useSearchParams();
  const stats = useQuery({
    ...getClinicNoShowStatsOptions({ path: { clinic_id: clinicId }, query: periodDates(params) }),
    placeholderData: keepPreviousData,
  });
  const overall = stats.data?.overall.rate;

  return (
    <OverviewPanel
      className="no-show-panel"
      title="No-shows"
      aside={overall === null || overall === undefined ? undefined : `${percent(overall)} in the period`}
      testId="no-show-panel"
    >
      <QueryView
        query={stats}
        loading="Loading no-shows"
        error="No-shows could not be loaded."
        isEmpty={(loaded) => loaded.overall.finished === 0}
        empty={<EmptyState message="No finished appointments yet." />}
      >
        {(loaded) => (
          <BarChart
            label="No-show rate by weekday"
            testId="no-show-chart"
            categories={loaded.byWeekday.map((bucket) => bucket.label)}
            tooltipTitles={loaded.byWeekday.map(
              (bucket) => `${bucket.label}: ${bucket.noShows} of ${bucket.finished}`,
            )}
            series={[
              {
                key: 'rate',
                label: 'No-show rate',
                tone: 'primary',
                values: loaded.byWeekday.map((bucket) => (bucket.rate === null ? null : bucket.rate)),
              },
            ]}
            formatValue={percent}
            formatTick={(rate) => `${Math.round(rate * 100)}%`}
          />
        )}
      </QueryView>
    </OverviewPanel>
  );
}
