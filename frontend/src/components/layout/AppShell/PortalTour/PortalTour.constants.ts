import type { Props } from 'react-joyride';

export const TOUR_OPTIONS: NonNullable<Props['options']> = {
  arrowColor: 'var(--mui-palette-background-paper)',
  arrowBase: 20,
  arrowSize: 10,
  beforeTimeout: 1000,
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
