import type { ForecastResponse } from '../../../../../../api/generated';

export function hasHistory(forecast: ForecastResponse): boolean {
  return forecast.actuals.some((day) => day.count > 0) || forecast.days.some((day) => day.booked > 0);
}
