import type { TourStep } from '../../../../lib/tours.types';

export type ChosenTour = { key: string; open: boolean; run: number };

export type ShowMenu = (open: boolean) => Promise<void>;

export type PortalTourState = {
  steps: TourStep[];
  running: boolean;
  run: number;
  finish: () => void;
  leave: () => void;
};

export type Props = { tour: PortalTourState; onMenu: ShowMenu };
