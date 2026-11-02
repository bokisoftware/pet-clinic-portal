import './NoShowPanel.css';
import { useAdminNoShowStats } from '../../../../../../api/hooks/useAdminInsights';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { BarChart } from '../../../../components/BarChart';
import { OverviewPanel } from '../OverviewPanel';

function percent(rate: number): string {
  return `${(Math.round(rate * 1000) / 10).toFixed(1)}%`;
}

type Props = { clinicId: string };

export function NoShowPanel({ clinicId }: Props) {
  const stats = useAdminNoShowStats(clinicId);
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
