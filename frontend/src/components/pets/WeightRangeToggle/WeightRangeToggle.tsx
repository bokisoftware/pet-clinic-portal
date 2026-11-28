import './WeightRangeToggle.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { RANGES } from './WeightRangeToggle.constants';
import type { Props, WeightRange } from './WeightRangeToggle.types';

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
