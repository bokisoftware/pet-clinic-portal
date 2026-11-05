import { DAY_FORMAT } from './ForecastChart.constants';

export function dayLabel(date: string, format = DAY_FORMAT): string {
  return format.format(new Date(`${date}T00:00:00Z`));
}

export function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}
