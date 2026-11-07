import type { Band, Point, PointerAt, Span } from './chartScale.types';
export const CHART_HEIGHT = 180;
export const MARGIN = { top: 8, right: 8, bottom: 24, left: 44 } as const;

export function niceMax(value: number, integer = false): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const steps = integer && magnitude === 1 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  const step = steps.find((candidate) => candidate * magnitude >= value) ?? 10;
  return step * magnitude;
}

function isRoundStep(step: number): boolean {
  const mantissa = step / 10 ** Math.floor(Math.log10(step));
  return [1, 2, 2.5, 5, 10].some((nice) => Math.abs(mantissa - nice) < 1e-9);
}

export function ticks(max: number, integer = false): number[] {
  const count = [5, 4, 2].find((divisor) => isRoundStep(max / divisor)) ?? 4;
  const all = Array.from({ length: count + 1 }, (_, index) => (max / count) * index);
  return integer ? all.filter((tick) => Number.isInteger(tick)) : all;
}

export function labelEvery(count: number, width: number, minGap = 44): number {
  if (count <= 0 || width <= 0) return 1;
  return Math.max(1, Math.ceil((count * minGap) / width));
}

export function linePath(points: readonly Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(' ');
}

export function linearScale(domain: Span, band: Band): (value: number) => number {
  const length = domain.to - domain.from;
  return (value) =>
    band.start + (length === 0 ? band.size / 2 : ((value - domain.from) / length) * band.size);
}

export function invertedScale(domain: Span, band: Band): (value: number) => number {
  return (value) => band.start + (1 - (value - domain.from) / (domain.to - domain.from)) * band.size;
}

export function nearestIndex(positions: readonly number[], target: number): number {
  let nearest = 0;
  positions.forEach((position, index) => {
    if (Math.abs(position - target) < Math.abs((positions[nearest] ?? 0) - target)) nearest = index;
  });
  return nearest;
}

export function pointerX(event: PointerAt): number {
  return event.clientX - event.currentTarget.getBoundingClientRect().left;
}
