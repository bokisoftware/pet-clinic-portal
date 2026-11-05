import type { ChosenStep } from './PortalTour.types';

export function currentStep(chosen: ChosenStep | null, key: string, unseen: boolean): number | null {
  if (chosen?.key === key) return chosen.index;
  return unseen ? 0 : null;
}
