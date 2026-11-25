import './TourCard.css';
import { useCallback, useId } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import clsx from 'clsx';
import type { TooltipRenderProps } from 'react-joyride';
import { useEscape } from './TourCard.hooks';

export function TourCard({
  backProps,
  closeProps,
  controls,
  index,
  isLastStep,
  primaryProps,
  size,
  skipProps,
  step,
}: TooltipRenderProps) {
  const titleId = useId();
  const bodyId = useId();
  const { skip: skipTour } = controls;
  const skip = useCallback(() => skipTour('button_close'), [skipTour]);
  useEscape(skip);

  return (
    <Paper
      elevation={8}
      className="tour-card"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      data-testid="tour-card"
    >
      <Stack direction="row" className="tour-head">
        <Typography id={titleId} variant="subtitle1" component="h2" className="tour-title">
          {step.title}
        </Typography>
        <IconButton
          size="small"
          aria-label="Close the tour"
          onClick={closeProps.onClick}
          data-testid="tour-close"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Typography id={bodyId} variant="body2" className="tour-body">
        {step.content}
      </Typography>
      <Stack direction="row" className="tour-foot">
        <Stack direction="row" className="tour-dots" role="group" aria-label={`Step ${index + 1} of ${size}`}>
          {Array.from({ length: size }, (_, position) => (
            <button
              key={position}
              type="button"
              className={clsx('tour-dot', position === index && 'current')}
              aria-label={`Go to step ${position + 1}`}
              aria-current={position === index ? 'step' : undefined}
              onClick={() => controls.go(position)}
              data-testid="tour-dot"
            />
          ))}
        </Stack>
        <Stack direction="row" className="tour-buttons">
          <Button size="small" onClick={skipProps.onClick} data-testid="tour-skip">
            Skip
          </Button>
          {index > 0 && (
            <Button size="small" onClick={backProps.onClick} data-testid="tour-back">
              Back
            </Button>
          )}
          <Button size="small" variant="contained" onClick={primaryProps.onClick} data-testid="tour-next">
            {isLastStep ? 'Done' : 'Next'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
