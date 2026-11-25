import type { Step } from 'react-joyride';
import type { TourStep } from '../../../../lib/tours.types';
import type { ChosenTour, ShowMenu } from './PortalTour.types';

export function isRunning(chosen: ChosenTour | null, key: string, unseen: boolean): boolean {
  if (chosen?.key === key) return chosen.open;
  return unseen;
}

function placementOf(step: TourStep): NonNullable<Step['placement']> {
  if (step.target === null) return 'center';
  return step.inMenu ? 'right-start' : 'bottom';
}

export function joyrideSteps(steps: TourStep[], onMenu: ShowMenu): Step[] {
  return steps.map((step) => ({
    target: step.target ?? 'body',
    placement: placementOf(step),
    title: step.title,
    content: step.body,
    before: () => onMenu(step.inMenu === true),
  }));
}
