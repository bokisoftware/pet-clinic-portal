import type { TourStep } from '../../../../lib/tours.types';

export type ChosenStep = { key: string; index: number | null };

export type PortalTourState = {
  steps: TourStep[];
  index: number | null;
  step: TourStep | undefined;
  show: (index: number) => void;
  finish: () => void;
  skip: () => void;
};

export type Props = { tour: PortalTourState; phone: boolean };
