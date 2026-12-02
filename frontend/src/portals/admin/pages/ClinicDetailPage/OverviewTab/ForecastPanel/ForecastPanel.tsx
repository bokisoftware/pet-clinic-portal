import './ForecastPanel.css';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { ForecastChart } from '../../../../components/ForecastChart';
import { OverviewPanel } from '../OverviewPanel';
import { useQuery } from '@tanstack/react-query';
import { getClinicForecastOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { ForecastResponse } from '../../../../../../api/generated';

function hasHistory(forecast: ForecastResponse): boolean {
  return forecast.actuals.some((day) => day.count > 0) || forecast.days.some((day) => day.booked > 0);
}

export type Props = { clinicId: string };

export function ForecastPanel({ clinicId }: Props) {
  const forecast = useQuery(getClinicForecastOptions({ path: { clinic_id: clinicId } }));

  return (
    <OverviewPanel
      className="forecast-panel"
      title="Demand"
      aside="Per week, last 8 and next 4"
      testId="forecast-panel"
    >
      <QueryView
        query={forecast}
        loading="Loading forecast"
        error="The forecast could not be loaded."
        isEmpty={(loaded) => !hasHistory(loaded)}
        empty={<EmptyState message="Not enough history for a forecast yet." />}
      >
        {(loaded) => (
          <ForecastChart actuals={loaded.actuals} forecast={loaded.days} testId="forecast-chart" />
        )}
      </QueryView>
    </OverviewPanel>
  );
}
