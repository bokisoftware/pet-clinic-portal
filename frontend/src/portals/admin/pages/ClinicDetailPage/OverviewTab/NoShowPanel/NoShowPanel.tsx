import './NoShowPanel.css';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getClinicNoShowStats } from '../../../../../../api/generated/insights';
import { getClinicNoShowStatsQueryKey } from '../../../../../../api/generated/insights/@tanstack/react-query.gen';
import { nullWhenMissing } from '../nullWhenMissing';
import type { Props } from './NoShowPanel.types';

function percent(rate: number): string {
  return `${(Math.round(rate * 1000) / 10).toFixed(1)}%`;
}

export function NoShowPanel({ clinicId }: Props) {
  const stats = useQuery({
    queryKey: getClinicNoShowStatsQueryKey({ path: { clinic_id: clinicId } }),
    queryFn: ({ signal }) =>
      nullWhenMissing(() => getClinicNoShowStats({ path: { clinic_id: clinicId }, signal })),
  });
  const data = stats.data;
  const overall = data?.overall.rate;

  return (
    <OverviewPanel
      className="no-show-panel"
      title="No-shows"
      aside={overall === null || overall === undefined ? undefined : `${percent(overall)} overall`}
      testId="no-show-panel"
    >
      {stats.isPending && <LoadingState label="Loading no-shows" />}
      {stats.isError && (
        <ErrorState message="No-shows could not be loaded." onRetry={() => void stats.refetch()} />
      )}
      {stats.isSuccess && (!data || data.overall.finished === 0) && (
        <EmptyState message="No finished appointments yet." />
      )}
      {data && data.overall.finished > 0 && (
        <BarChart
          label="No-show rate by weekday"
          testId="no-show-chart"
          categories={data.byWeekday.map((bucket) => bucket.label)}
          tooltipTitles={data.byWeekday.map(
            (bucket) => `${bucket.label}: ${bucket.noShows} of ${bucket.finished}`,
          )}
          series={[
            {
              key: 'rate',
              label: 'No-show rate',
              tone: 'primary',
              values: data.byWeekday.map((bucket) => (bucket.rate === null ? null : bucket.rate)),
            },
          ]}
          formatValue={percent}
          formatTick={(rate) => `${Math.round(rate * 100)}%`}
        />
      )}
    </OverviewPanel>
  );
}
