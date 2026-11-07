import { formatKgChange } from '../../lib/weights';
import { formatDayMonth } from '../../lib/dates';
import type { WeightPoint } from '../../lib/weights.types';
import { invertedScale, linearScale, linePath } from '../../../../lib/chartScale';
import type { WeightPlot } from './WeightChart.types';
import { HEIGHT, PAD } from './WeightChart.constants';

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function changeSince(latest: WeightPoint | undefined, previous: WeightPoint | undefined): string {
  if (!latest || !previous) return '';
  return `${formatKgChange(latest.kg - previous.kg)} since ${formatDayMonth(previous.at)}`;
}

export function weightPlot(points: WeightPoint[], width: number): WeightPlot {
  const kgs = points.map((point) => point.kg);
  const rawMin = Math.min(...kgs);
  const rawMax = Math.max(...kgs);
  const spread = Math.max(rawMax - rawMin, 1);
  const min = Math.floor((rawMin - spread * 0.15) * 2) / 2;
  const max = Math.ceil((rawMax + spread * 0.15) * 2) / 2;
  const times = points.map((point) => Date.parse(point.at));
  const bottom = HEIGHT - PAD.bottom;
  const x = linearScale(
    { from: times[0] ?? 0, to: times.at(-1) ?? 1 },
    { start: PAD.left, size: Math.max(width - PAD.left - PAD.right, 1) },
  );
  const y = invertedScale({ from: min, to: max }, { start: PAD.top, size: bottom - PAD.top });
  const coords = points.map((point, index) => ({ x: x(times[index] ?? 0), y: y(point.kg) }));
  const line = linePath(coords);
  const area =
    coords.length > 1 ? `${line} L${coords.at(-1)?.x ?? 0},${bottom} L${coords[0]?.x ?? 0},${bottom} Z` : '';
  return { ticks: [min, (min + max) / 2, max], y, coords, line, area, bottom };
}
