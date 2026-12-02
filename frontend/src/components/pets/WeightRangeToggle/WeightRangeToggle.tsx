import './WeightRangeToggle.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

const RANGES: RangeOption[] = [
  { value: '6m', label: '6 months', days: 183 },
  { value: '1y', label: '1 year', days: 365 },
  { value: 'all', label: 'All', days: null },
];

export const DEFAULT_RANGE: WeightRange = '1y';

const DAY_MS = 24 * 60 * 60 * 1000;

export function rangeStart(range: WeightRange, now: number): number {
  const days = RANGES.find((option) => option.value === range)?.days ?? null;
  return days === null ? Number.NEGATIVE_INFINITY : now - days * DAY_MS;
}

export function withinRange<T>(points: T[], timeOf: (point: T) => number, start: number): T[] {
  const kept = points.filter((point) => timeOf(point) >= start);
  return kept.length > 0 ? kept : points.slice(-1);
}

export type WeightRange = '6m' | '1y' | 'all';

type RangeOption = { value: WeightRange; label: string; days: number | null };

export type Props = { value: WeightRange; onChange: (value: WeightRange) => void };

export function WeightRangeToggle({ value, onChange }: Props) {
  return (
    <ToggleButtonGroup
      className="weight-range-toggle"
      exclusive
      size="small"
      value={value}
      onChange={(_, next: WeightRange | null) => next && onChange(next)}
      aria-label="Period"
      data-testid="weight-range"
    >
      {RANGES.map((option) => (
        <ToggleButton key={option.value} value={option.value} data-testid={`weight-range-${option.value}`}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
