import type { WeightTrendResponse } from '../../../../../api/generated';
import { invertedScale, linearScale, linePath } from '../../../../../lib/chartScale';
import { DAY_MS, formatDate, signOf } from '../../../../../lib/format';
import { DAYS_PER_MONTH, HEIGHT, PAD } from './WeightTrendChart.constants';
import type { KgAxis, PlotPoint, TickAnchor, TrendPlot, TrendSeries } from './WeightTrendChart.types';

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

function plotPoints(points: WeightTrendResponse['history'], projected: boolean): PlotPoint[] {
  return points.map((point) => ({ time: Date.parse(point.measuredAt), kg: point.kg, projected }));
}

export function trendSeries(trend: WeightTrendResponse): TrendSeries {
  const history = plotPoints(trend.history, false);
  const projection = plotPoints(trend.projection, true);
  const anchor = projection[0];
  const first = history[0];
  const slopePerDay = trend.slopeKgPerMonth === null ? null : trend.slopeKgPerMonth / DAYS_PER_MONTH;
  const trendLine =
    anchor && first && slopePerDay !== null
      ? [
          { time: first.time, kg: anchor.kg + slopePerDay * ((first.time - anchor.time) / DAY_MS) },
          { time: anchor.time, kg: anchor.kg },
        ]
      : [];
  return { history, projection, anchor, trendLine, hoverable: [...history, ...projection.slice(1)] };
}

function kgAxis(kgs: number[]): KgAxis {
  const rawMin = Math.min(...kgs);
  const rawMax = Math.max(...kgs);
  const step = niceStep(Math.max(rawMax - rawMin, 0.4));
  const min = Math.floor((rawMin - step * 0.25) / step) * step;
  const max = Math.ceil((rawMax + step * 0.25) / step) * step;
  const ticks: number[] = [];
  for (let tick = min; tick <= max + step / 2; tick += step) ticks.push(Number(tick.toFixed(3)));
  return { ticks, min, max };
}

function timeTicksOf(start: number, end: number, width: number): number[] {
  if (end === start) return [start];
  const count = width < 480 ? 3 : 5;
  return Array.from({ length: count }, (_, index) => start + ((end - start) * index) / (count - 1));
}

export function trendPlot(trend: WeightTrendResponse, width: number): TrendPlot {
  const series = trendSeries(trend);
  const kgs = [...series.hoverable, ...series.trendLine].map((point) => point.kg);
  if (trend.expectedKg !== null) kgs.push(trend.expectedKg);
  const { ticks, min, max } = kgAxis(kgs);
  const times = series.hoverable.map((point) => point.time);
  const start = Math.min(...times);
  const end = Math.max(...times);
  const bottom = HEIGHT - PAD.bottom;
  const x = linearScale(
    { from: start, to: end },
    { start: PAD.left, size: Math.max(width - PAD.left - PAD.right, 1) },
  );
  const y = invertedScale({ from: min, to: max }, { start: PAD.top, size: bottom - PAD.top });
  return {
    ...series,
    ticks,
    timeTicks: timeTicksOf(start, end, width),
    x,
    y,
    path: (points) => linePath(points.map((point) => ({ x: x(point.time), y: y(point.kg) }))),
    bottom,
  };
}
