import './TourCard.css';
import { useCallback, useId, useState } from 'react';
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
  const [folded, setFolded] = useState<boolean | null>(null);
  const { skip: skipTour } = controls;
  const skip = useCallback(() => skipTour('button_close'), [skipTour]);
  useEscape(skip);
  const data = stepData(step.data);
  const docked = data?.kind === 'do';
  const small = docked && (folded ?? data.phone);

  return (
    <Paper
      elevation={8}
      className={clsx('tour-card', docked && 'docked', small && 'small')}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={small ? undefined : bodyId}
      data-testid="tour-card"
      data-kind={data?.kind ?? 'show'}
    >
      <TourHead
        titleId={titleId}
        title={step.title}
        foldable={docked}
        small={small}
        onFold={() => setFolded(!small)}
        onClose={closeProps.onClick}
      />
      {!small && (
        <>
          <Typography id={bodyId} variant="body2" className="tour-body">
            {step.content}
          </Typography>
          {data?.kind === 'do' && <TourTask done={data.done} />}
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
        </>
      )}
    </Paper>
  );
}
