import './TourButtons.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import type { Props } from './TourButtons.types';

export function TourButtons({ first, last, onSkip, onBack, onNext }: Props) {
  return (
    <Stack direction="row" className="tour-buttons">
      <Button size="small" onClick={onSkip} data-testid="tour-skip">
        Skip
      </Button>
      {!first && (
        <Button size="small" onClick={onBack} data-testid="tour-back">
          Back
        </Button>
      )}
      <Button size="small" variant="contained" onClick={onNext} data-testid="tour-next">
        {last ? 'Done' : 'Next'}
      </Button>
    </Stack>
  );
}
