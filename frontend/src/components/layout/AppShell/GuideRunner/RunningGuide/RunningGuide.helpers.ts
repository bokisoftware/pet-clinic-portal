import type { Step } from 'react-joyride';
import { stepTick } from '../../../../../lib/guide';
import type { GuideStep } from '../../../../../lib/guide.types';
import { DOCK_ID } from '../GuideRunner.constants';
import type { StepData, StepSource } from './RunningGuide.types';

function placementOf(step: GuideStep, phone: boolean): NonNullable<Step['placement']> {
  if (step.kind === 'do') return phone ? 'bottom-start' : 'top-start';
  if (step.target === undefined) return 'center';
  return step.inMenu ? 'right-start' : 'bottom';
}

export function joyrideSteps({ tutorial, steps, done, arrive, phone }: StepSource): Step[] {
  return steps.map((step, index) => {
    const tick = stepTick(tutorial, index, step);
    const data: StepData = { kind: step.kind ?? 'show', tick, done: done(tick), phone };
    const docked = step.kind === 'do';
    return {
      target: docked ? `#${DOCK_ID}` : (step.target ?? 'body'),
      placement: placementOf(step, phone),
      title: step.title,
      content: step.body,
      data,
      before: () => arrive(index),
      ...(docked
        ? {
            hideOverlay: true,
            isFixed: true,
            disableFocusTrap: true,
            skipScroll: true,
            floatingOptions: { hideArrow: true },
          }
        : {}),
    };
  });
}

export function onPage(href: string): boolean {
  const [path = '', query = ''] = href.split('?');
  if (window.location.pathname !== path) return false;
  const wanted = new URLSearchParams(query);
  const current = new URLSearchParams(window.location.search);
  return [...wanted].every(([key, value]) => current.get(key) === value);
}

export function stepData(value: unknown): StepData | null {
  if (typeof value !== 'object' || value === null) return null;
  if (!('kind' in value) || !('tick' in value) || !('done' in value)) return null;
  const { kind, tick, done } = value;
  if ((kind !== 'show' && kind !== 'do') || typeof tick !== 'string' || typeof done !== 'boolean')
    return null;
  return { kind, tick, done, phone: 'phone' in value && value.phone === true };
}
