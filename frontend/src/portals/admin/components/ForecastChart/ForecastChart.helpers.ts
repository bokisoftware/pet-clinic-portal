import { DAY_FORMAT } from './ForecastChart.constants';
import type { ActualPoint, ForecastPoint } from './ForecastChart.types';

export function dayLabel(date: string, format = DAY_FORMAT): string {
  return format.format(new Date(`${date}T00:00:00Z`));
}

export function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}

export function dayCaption(actual: ActualPoint | undefined, predicted: ForecastPoint | undefined): string {
  if (actual) return `${actual.count} appointments`;
  if (predicted)
    return `Expected ${round(predicted.expected)} (${round(predicted.lower)}–${round(predicted.upper)})`;
  return '';
}
