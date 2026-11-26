import type { Step } from 'react-joyride';
import { stepTick } from '../../../../../lib/guide';
import type { GuideStep } from '../../../../../lib/guide.types';
import { DOCK_ID, STILL_CHECKS, TARGET_POLL_MS } from '../GuideRunner.constants';
import type { StepData, StepSource } from './RunningGuide.types';

function placementOf(step: GuideStep, phone: boolean): NonNullable<Step['placement']> {
  if (step.kind === 'do') return phone ? 'bottom-start' : 'top-start';
  if (step.target === undefined) return 'center';
  return step.inMenu ? 'right-start' : 'bottom';
}

function withoutTarget(step: GuideStep): GuideStep {
  const { target: _target, inMenu: _inMenu, ...rest } = step;
  return rest;
}

export function joyrideSteps({ tutorial, steps, done, arrive, phone, missing }: StepSource): Step[] {
  return steps.map((given, index) => {
    const step = missing.has(index) ? withoutTarget(given) : given;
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

function shownElement(selector: string): Element | undefined {
  return [...document.querySelectorAll(selector)].find((element) => element.getClientRects().length > 0);
}

export function whenShown(selector: string, timeoutMs: number): Promise<Element | undefined> {
  return new Promise((resolve) => {
    const started = Date.now();
    const check = () => {
      const found = shownElement(selector);
      if (found || Date.now() - started >= timeoutMs) resolve(found);
      else window.setTimeout(check, TARGET_POLL_MS);
    };
    check();
  });
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
  });
}

function topOf(element: Element): number {
  const scroller = document.scrollingElement;
  return Math.round(element.getBoundingClientRect().top + (scroller?.scrollTop ?? 0));
}

async function whenStill(element: Element, timeoutMs: number): Promise<void> {
  const started = Date.now();
  let last = topOf(element);
  let same = 0;
  while (same < STILL_CHECKS && Date.now() - started < timeoutMs) {
    await new Promise((resolve) => window.setTimeout(resolve, TARGET_POLL_MS));
    const now = topOf(element);
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

export async function settleOn(selector: string, timeoutMs: number, moved: boolean): Promise<boolean> {
  const target = await whenShown(selector, timeoutMs);
  if (!target) return false;
  if (moved) await whenStill(target, timeoutMs);
  target.scrollIntoView?.({ block: 'center', inline: 'nearest' });
  await nextFrame();
  return true;
}
