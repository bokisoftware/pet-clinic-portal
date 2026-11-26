import type { Props } from 'react-joyride';

export const TOUR_OPTIONS: NonNullable<Props['options']> = {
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

export const TOUR_STYLES: NonNullable<Props['styles']> = {
  spotlight: { className: 'tour-ring' },
};

export const DOCK_ID = 'guide-dock';

export const AUTO_NEXT_MS = 1200;

export const PROGRESS_REFRESH_MS = 4000;

export const NEVER = new Promise<void>(() => undefined);

export const TARGET_POLL_MS = 100;

export const TARGET_WAIT_MS = 6000;

export const STILL_CHECKS = 4;
