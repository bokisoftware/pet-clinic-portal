import type { TickAnchor } from './WeightTrendChart.types';
import { formatDate, signOf } from '../../../../../lib/format';

export function formatSlope(kgPerMonth: number): string {
  const sign = signOf(kgPerMonth);
  const size = Math.abs(kgPerMonth);
  const amount =
    size < 0.1
      ? `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(size * 1000)} g`
      : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(size)} kg`;
  return `${sign}${amount} a month`;
}

export function formatDay(time: number): string {
  return formatDate(new Date(time).toISOString());
}

export function formatMonth(time: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(time));
}

export function niceStep(span: number): number {
  const raw = span / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const steps = [1, 2, 2.5, 5, 10].map((step) => step * magnitude);
  return steps.find((step) => step >= raw) ?? raw;
}

export function tickAnchor(index: number, count: number): TickAnchor {
  if (index === 0) return 'start';
  return index === count - 1 ? 'end' : 'middle';
}
