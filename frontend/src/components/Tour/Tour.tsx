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
import { cssVars, type CssVars } from '../../lib/cssVars';
import type { TourStep } from '../../lib/tours';

type Props = {
  steps: TourStep[];
  index: number;
  onIndex: (index: number) => void;
  onFinish: () => void;
  onSkip: () => void;
  docked?: boolean;
};

type Box = { top: number; left: number; width: number; height: number };

const FIND_ATTEMPTS = 20;
const FIND_INTERVAL_MS = 50;
const SPOTLIGHT_PAD = 6;

type Band = { side: 'top' | 'left' | 'right' | 'bottom'; vars: CssVars };

function dimBands(box: Box | null): Band[] {
  const top = box ? Math.max(0, box.top - SPOTLIGHT_PAD) : 0;
  const left = box ? Math.max(0, box.left - SPOTLIGHT_PAD) : 0;
  const right = box ? box.left + box.width + SPOTLIGHT_PAD : 0;
  const bottom = box ? box.top + box.height + SPOTLIGHT_PAD : 0;
  return [
    {
      side: 'top',
      vars: { '--band-top': '0px', '--band-left': '0px', '--band-right': '0px', '--band-height': `${top}px` },
    },
    {
      side: 'bottom',
      vars: {
        '--band-top': `${bottom}px`,
        '--band-left': '0px',
        '--band-right': '0px',
        '--band-height': 'auto',
      },
    },
    {
      side: 'left',
      vars: {
        '--band-top': `${top}px`,
        '--band-left': '0px',
        '--band-width': `${left}px`,
        '--band-height': `${bottom - top}px`,
      },
    },
    {
      side: 'right',
      vars: {
        '--band-top': `${top}px`,
        '--band-left': `${right}px`,
        '--band-right': '0px',
        '--band-height': `${bottom - top}px`,
      },
    },
  ];
}

function boxOf(element: Element | null): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

export function Tour({ steps, index, onIndex, onFinish, onSkip, docked = false }: Props) {
  const step = steps[index];
  const titleId = useId();
  const bodyId = useId();
  const card = useRef<HTMLDivElement | null>(null);
  const [anchor, setAnchor] = useState<Element | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [arrow, setArrow] = useState<HTMLSpanElement | null>(null);
  const last = index === steps.length - 1;

  useEffect(() => {
    if (!step?.target) {
      setAnchor(null);
      setBox(null);
      return;
    }
    const selector = step.target;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const found = [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0);
      if (found || attempts >= FIND_ATTEMPTS) {
        window.clearInterval(timer);
        if (found) found.scrollIntoView?.({ block: 'nearest' });
        setAnchor(found ?? null);
        setBox(boxOf(found ?? null));
      }
    }, FIND_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [step?.target]);

  useEffect(() => {
    if (!anchor) return;
    const follow = () => setBox(boxOf(anchor));
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [anchor]);

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    function onEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onSkip();
    }
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [onSkip]);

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
          {steps.map((s, i) => (
            <button
              key={s.title}
              type="button"
              className={clsx('tour-dot', i === index && 'current')}
              aria-label={`Go to step ${i + 1}: ${s.title}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => onIndex(i)}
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
      {docked ? (
        <div className="tour-dock">{content}</div>
      ) : anchor ? (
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
      ) : (
        <div className="tour-centre">{content}</div>
      )}
    </div>
  );
}
