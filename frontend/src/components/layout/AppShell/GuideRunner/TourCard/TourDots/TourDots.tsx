import './TourDots.css';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';

export type Props = { index: number; size: number; onGo: (index: number) => void };

export function TourDots({ index, size, onGo }: Props) {
  return (
    <Stack direction="row" className="tour-dots" role="group" aria-label={`Step ${index + 1} of ${size}`}>
      {Array.from({ length: size }, (_, position) => (
        <button
          key={position}
          type="button"
          className={clsx('tour-dot', position === index && 'current')}
          aria-label={`Go to step ${position + 1}`}
          aria-current={position === index ? 'step' : undefined}
          onClick={() => onGo(position)}
          data-testid="tour-dot"
        />
      ))}
    </Stack>
  );
}
