import type { MouseEventHandler } from 'react';

export type Props = {
  first: boolean;
  last: boolean;
  onSkip: MouseEventHandler<HTMLElement>;
  onBack: MouseEventHandler<HTMLElement>;
  onNext: MouseEventHandler<HTMLElement>;
};
