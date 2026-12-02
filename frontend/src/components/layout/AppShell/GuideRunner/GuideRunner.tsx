import './GuideRunner.css';
import { useGuide } from './GuideRunner.hooks';
import { RunningGuide } from './RunningGuide';
import type { Portal, TutorialState } from '../../../../api/generated';
import type { GuidePlace, GuideStep, Tutorial } from '../../../../lib/guide';
import type { Props as JoyrideProps } from 'react-joyride';

export const TOUR_OPTIONS: NonNullable<JoyrideProps['options']> = {
  arrowColor: 'var(--mui-palette-background-paper)',
  arrowBase: 20,
  arrowSize: 10,
  beforeTimeout: 8000,
  targetWaitTimeout: 4000,
  buttons: ['back', 'close', 'primary', 'skip'],
  closeButtonAction: 'skip',
  dismissKeyAction: false,
  overlayClickAction: false,
  skipBeacon: true,
  spotlightPadding: 4,
  spotlightRadius: 12,
  zIndex: 1400,
};

export const TOUR_STYLES: NonNullable<JoyrideProps['styles']> = {
  spotlight: { className: 'tour-ring' },
};

export const DOCK_ID = 'guide-dock';

export const AUTO_NEXT_MS = 1200;

export const PROGRESS_REFRESH_MS = 4000;

export const NEVER = new Promise<void>(() => undefined);

export const TARGET_POLL_MS = 100;

export const TARGET_WAIT_MS = 6000;

export const STILL_CHECKS = 4;

export type ShowMenu = (open: boolean) => Promise<void>;

type RunningTutorial = { tutorial: Tutorial; steps: GuideStep[]; index: number; run: number };

export type GuideState = {
  running: RunningTutorial | null;
  place: GuidePlace | null;
  end: (state: TutorialState) => void;
};

export type Props = { portal: Portal; onMenu: ShowMenu };

export function GuideRunner({ portal, onMenu }: Props) {
  const guide = useGuide(portal);
  const running = guide.running;
  return (
    <>
      <div id={DOCK_ID} className="guide-dock" aria-hidden="true" />
      {running && (
        <RunningGuide
          key={`${running.tutorial.id}:${String(running.run)}`}
          tutorial={running.tutorial}
          steps={running.steps}
          start={running.index}
          portal={portal}
          place={guide.place}
          onMenu={onMenu}
          onEnd={guide.end}
        />
      )}
    </>
  );
}
