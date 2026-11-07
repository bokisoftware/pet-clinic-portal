import './NoShowPanel.css';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getClinicNoShowStatsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './NoShowPanel.types';
import { percent } from './NoShowPanel.helpers';

export function NoShowPanel({ clinicId }: Props) {
  const stats = useQuery(getClinicNoShowStatsOptions({ path: { clinic_id: clinicId } }));
  const overall = stats.data?.overall.rate;

  return (
    <OverviewPanel
      className="no-show-panel"
      title="No-shows"
      aside={overall === null || overall === undefined ? undefined : `${percent(overall)} overall`}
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
