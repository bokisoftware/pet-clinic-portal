import './ForecastPanel.css';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { ForecastChart } from '../../../../components/ForecastChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getClinicForecast } from '../../../../../../api/generated/insights';
import { getClinicForecastQueryKey } from '../../../../../../api/generated/insights/@tanstack/react-query.gen';
import { nullWhenMissing } from '../nullWhenMissing';
import type { Props } from './ForecastPanel.types';

export function ForecastPanel({ clinicId }: Props) {
  const forecast = useQuery({
    queryKey: getClinicForecastQueryKey({ path: { clinic_id: clinicId } }),
    queryFn: ({ signal }) =>
      nullWhenMissing(() => getClinicForecast({ path: { clinic_id: clinicId }, signal })),
  });

  return (
    <OverviewPanel
      className="forecast-panel"
      title="Demand"
      aside="Last 8 weeks and next 4"
      testId="forecast-panel"
    >
      {forecast.isPending && <LoadingState label="Loading forecast" />}
      {forecast.isError && (
        <ErrorState message="The forecast could not be loaded." onRetry={() => void forecast.refetch()} />
      )}
      {forecast.isSuccess && !forecast.data && (
        <EmptyState message="Not enough history for a forecast yet." />
      )}
      {forecast.data && (
        <ForecastChart
          actuals={forecast.data.actuals}
          forecast={forecast.data.days}
          testId="forecast-chart"
        />
      )}
    </OverviewPanel>
  );
}
