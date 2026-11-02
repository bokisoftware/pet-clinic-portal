import './ForecastPanel.css';
import { useAdminDemandForecast } from '../../../../../../api/hooks/useAdminInsights';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { ForecastChart } from '../../../../components/ForecastChart';
import { OverviewPanel } from '../OverviewPanel';

type Props = { clinicId: string };

export function ForecastPanel({ clinicId }: Props) {
  const forecast = useAdminDemandForecast(clinicId);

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
