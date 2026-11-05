import type { PlotPoint, Point } from './LineChart.types';

export function segments(points: PlotPoint[]): Point[][] {
  const out: Point[][] = [];
  let current: Point[] = [];
  for (const point of points) {
    if (point.y === null) {
      if (current.length) out.push(current);
      current = [];
    } else current.push({ x: point.x, y: point.y });
  }
  if (current.length) out.push(current);
  return out;
}
