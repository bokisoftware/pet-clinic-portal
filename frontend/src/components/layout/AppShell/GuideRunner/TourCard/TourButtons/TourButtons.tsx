import './TourButtons.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import type { MouseEventHandler } from 'react';

export type Props = {
  first: boolean;
  last: boolean;
  onSkip: MouseEventHandler<HTMLElement>;
  onBack: MouseEventHandler<HTMLElement>;
  onNext: MouseEventHandler<HTMLElement>;
};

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
