import './ForecastPanel.css';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../../components/ui/LoadingState';
import { ForecastChart } from '../../../../components/ForecastChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getClinicForecastOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './ForecastPanel.types';
import { hasHistory } from './ForecastPanel.helpers';

export function ForecastPanel({ clinicId }: Props) {
  const forecast = useQuery(getClinicForecastOptions({ path: { clinic_id: clinicId } }));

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
      {forecast.data && !hasHistory(forecast.data) && (
        <EmptyState message="Not enough history for a forecast yet." />
      )}
      {forecast.data && hasHistory(forecast.data) && (
        <ForecastChart
          actuals={forecast.data.actuals}
          forecast={forecast.data.days}
          testId="forecast-chart"
        />
      )}
    </OverviewPanel>
  );
}
