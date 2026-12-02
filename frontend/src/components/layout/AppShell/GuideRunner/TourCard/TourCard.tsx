import './TourCard.css';
import { useCallback, useId } from 'react';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { TooltipRenderProps } from 'react-joyride';
import { stepData } from '../RunningGuide/RunningGuide.helpers';
import { TourButtons } from './TourButtons';
import { TourDots } from './TourDots';
import { TourHead } from './TourHead';
import { TourTask } from './TourTask';
import { useEffect } from 'react';

function useEscape(onEscape: () => void) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onEscape();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onEscape]);
}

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
  const data = stepData(step.data);
  const docked = data?.kind === 'do';

  return (
    <Paper
      elevation={8}
      className={clsx('tour-card', docked && 'docked')}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      data-testid="tour-card"
      data-kind={data?.kind ?? 'show'}
    >
      <TourHead titleId={titleId} title={step.title} onClose={closeProps.onClick} />
      <Typography id={bodyId} variant="body2" className="tour-body">
        {step.content}
      </Typography>
      {docked && <TourTask done={data.done} />}
      <Stack direction="row" className="tour-foot">
        <TourDots index={index} size={size} onGo={controls.go} />
        <TourButtons
          first={index === 0}
          last={isLastStep}
          onSkip={skipProps.onClick}
          onBack={backProps.onClick}
          onNext={primaryProps.onClick}
        />
      </Stack>
    </Paper>
  );
}
