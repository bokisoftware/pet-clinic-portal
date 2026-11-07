import './Tour.css';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import clsx from 'clsx';
import { cssVars } from '../../../../../lib/cssVars';
import type { Props } from './Tour.types';
import { SPOTLIGHT_PAD } from './Tour.constants';
import { dimBands } from './Tour.helpers';
import { useEscape, useTourTarget } from './Tour.hooks';

export function Tour({ steps, index, onIndex, onFinish, onSkip, docked = false }: Props) {
  const step = steps[index];
  const titleId = useId();
  const bodyId = useId();
  const card = useRef<HTMLDivElement | null>(null);
  const { anchor, box } = useTourTarget(step?.target);
  const [arrow, setArrow] = useState<HTMLSpanElement | null>(null);
  const last = index === steps.length - 1;

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [index]);

  useEscape(onSkip);

  if (!step) return null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight' && !last) onIndex(index + 1);
    else if (event.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
  }

  const content = (
    <Paper
      ref={card}
      elevation={8}
      className={clsx('tour-card', docked && 'docked')}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-testid="tour-card"
    >
      <Stack direction="row" className="tour-head">
        <Typography id={titleId} variant="subtitle1" component="h2" className="tour-title">
          {step.title}
        </Typography>
        <IconButton size="small" aria-label="Close the tour" onClick={onSkip} data-testid="tour-close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Typography id={bodyId} variant="body2" className="tour-body">
        {step.body}
      </Typography>
      <Stack direction="row" className="tour-foot">
        <Stack
          direction="row"
          className="tour-dots"
          role="group"
          aria-label={`Step ${index + 1} of ${steps.length}`}
        >
          {steps.map((dot, position) => (
            <button
              key={dot.title}
              type="button"
              className={clsx('tour-dot', position === index && 'current')}
              aria-label={`Go to step ${position + 1}: ${dot.title}`}
              aria-current={position === index ? 'step' : undefined}
              onClick={() => onIndex(position)}
              data-testid="tour-dot"
            />
          ))}
        </Stack>
        <Stack direction="row" className="tour-buttons">
          <Button size="small" onClick={onSkip} data-testid="tour-skip">
            Skip
          </Button>
          {index > 0 && (
            <Button size="small" onClick={() => onIndex(index - 1)} data-testid="tour-back">
              Back
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            onClick={() => (last ? onFinish() : onIndex(index + 1))}
            data-testid="tour-next"
          >
            {last ? 'Done' : 'Next'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );

  return (
    <div className="tour" data-testid="tour">
      {dimBands(box).map((band) => (
        <div
          key={band.side}
          className={`tour-dim tour-dim-${band.side}`}
          aria-hidden="true"
          ref={cssVars(band.vars)}
        />
      ))}
      {box && (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          ref={cssVars({
            '--tour-top': `${box.top - SPOTLIGHT_PAD}px`,
            '--tour-left': `${box.left - SPOTLIGHT_PAD}px`,
            '--tour-width': `${box.width + 2 * SPOTLIGHT_PAD}px`,
            '--tour-height': `${box.height + 2 * SPOTLIGHT_PAD}px`,
          })}
        />
      )}
      {docked && <div className="tour-dock">{content}</div>}
      {!docked && anchor && (
        <Popper
          open
          anchorEl={anchor}
          placement="right-start"
          className="tour-popper"
          modifiers={[
            { name: 'offset', options: { offset: [-8, 22] } },
            { name: 'flip', options: { fallbackPlacements: ['bottom-start', 'left-start', 'top-start'] } },
            { name: 'preventOverflow', options: { padding: 16 } },
            { name: 'arrow', options: { element: arrow, padding: 18 } },
          ]}
        >
          <span className="tour-arrow" ref={setArrow} />
          {content}
        </Popper>
      )}
      {!docked && !anchor && <div className="tour-centre">{content}</div>}
    </div>
  );
}
