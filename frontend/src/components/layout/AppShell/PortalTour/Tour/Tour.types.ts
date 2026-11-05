import type { CssVars } from '../../../../../lib/cssVars.types';
import type { TourStep } from '../../../../../lib/tours.types';

export type Props = {
  steps: TourStep[];
  index: number;
  onIndex: (index: number) => void;
  onFinish: () => void;
  onSkip: () => void;
  docked?: boolean;
};

export type Box = { top: number; left: number; width: number; height: number };

export type Band = { side: 'top' | 'left' | 'right' | 'bottom'; vars: CssVars };
