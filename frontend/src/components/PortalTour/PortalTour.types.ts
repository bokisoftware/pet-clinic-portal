import type { TourPortal } from '../../lib/tours.types';

export type Props = {
  portal: TourPortal;
  phone: boolean;
  onMenu: (open: boolean) => void;
  onActive: (active: boolean) => void;
};
