import type { WeightTrendResponse } from '../../../../../api/generated';
import { DAY_MS, formatNumber, signOf } from '../../../../../lib/format';
import { AXIS_HEADROOM, DAYS_PER_MONTH, MIN_AXIS_SHARE } from './WeightTrendChart.constants';
import type { TrendSeries } from './WeightTrendChart.types';

export function formatSlope(kgPerMonth: number): string {
  const sign = signOf(kgPerMonth);
  const size = Math.abs(kgPerMonth);
  const amount = size < 0.1 ? `${formatNumber(size * 1000)} g` : `${formatNumber(size, 2)} kg`;
  return `${sign}${amount} a month`;
}

export function trendSeries(trend: WeightTrendResponse): TrendSeries {
  const history = new Map(trend.history.map((point) => [Date.parse(point.measuredAt), point.kg]));
  const projection = new Map(trend.projection.map((point) => [Date.parse(point.measuredAt), point.kg]));
  const [anchorTime, anchorKg] = [...projection][0] ?? [];
  const firstTime = [...history.keys()][0];
  const slopePerDay = trend.slopeKgPerMonth === null ? null : trend.slopeKgPerMonth / DAYS_PER_MONTH;
  const line = new Map<number, number>();
  if (anchorTime !== undefined && anchorKg !== undefined && firstTime !== undefined && slopePerDay !== null) {
    line.set(firstTime, anchorKg + slopePerDay * ((firstTime - anchorTime) / DAY_MS));
    line.set(anchorTime, anchorKg);
  }
  const times = [...new Set([...history.keys(), ...projection.keys(), ...line.keys()])].sort(
    (first, second) => first - second,
  );
  const at = (values: Map<number, number>) => times.map((time) => values.get(time) ?? null);
  return {
    times,
    measured: at(history),
    trendLine: at(line),
    projection: at(projection),
    hasTrend: line.size > 0,
    hasProjection: projection.size > 1,
    now: anchorTime ?? null,
  };
}

export function weightAxis(series: TrendSeries): { min: number; max: number } | Record<string, never> {
  const values = [...series.measured, ...series.trendLine, ...series.projection].filter(
    (value): value is number => value !== null,
  );
  if (values.length === 0) return {};
  const low = Math.min(...values);
  const high = Math.max(...values);
  const middle = (low + high) / 2;
  const half = Math.max((high - low) / 2, middle * MIN_AXIS_SHARE) * AXIS_HEADROOM;
  return { min: Math.max(0, middle - half), max: middle + half };
}
