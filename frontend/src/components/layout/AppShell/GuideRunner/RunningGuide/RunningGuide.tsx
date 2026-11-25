import './RunningGuide.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EVENTS, LIFECYCLE, STATUS, useJoyride, type EventData } from 'react-joyride';
import { useNavigate } from 'react-router';
import { homeFor } from '../../../../../auth/store';
import { useAuth } from '../../../../../auth/useAuth';
import { stepHref, stepTick } from '../../../../../lib/guide';
import { moveTutorial } from '../../../../../lib/guide.store';
import { markScenarioStep } from '../../../../../lib/scenarios';
import { usePhone } from '../../../../../lib/usePhone';
import { AUTO_NEXT_MS, NEVER, TOUR_OPTIONS, TOUR_STYLES } from '../GuideRunner.constants';
import { TourCard } from '../TourCard';
import { joyrideSteps, onPage } from './RunningGuide.helpers';
import { useGuideProgress } from './RunningGuide.hooks';
import type { Props } from './RunningGuide.types';

export function RunningGuide({ tutorial, steps, start, portal, place, onMenu, onEnd }: Props) {
  const navigate = useNavigate();
  const { switchDemo } = useAuth();
  const phone = usePhone();
  const done = useGuideProgress(steps.some((step) => step.kind === 'do'));
  const [waiting, setWaiting] = useState<number | null>(null);

  const arrive = useCallback(
    async (index: number) => {
      const step = steps[index];
      if (!step) return;
      moveTutorial(index);
      if (step.role !== portal) {
        const me = await switchDemo(step.role);
        const href = stepHref(step, { clinicSlug: place?.clinicSlug ?? '', clinicId: me.clinicId ?? null });
        void navigate(href ?? homeFor(me), { replace: true });
        return NEVER;
      }
      const href = place ? stepHref(step, place) : null;
      if (href !== null && !onPage(href)) void navigate(href);
      await onMenu(step.inMenu === true);
      if (step.kind !== 'do' && step.tick === undefined) markScenarioStep(stepTick(tutorial, index, step));
    },
    [steps, portal, place, tutorial, switchDemo, navigate, onMenu],
  );

  const joySteps = useMemo(
    () => joyrideSteps({ tutorial, steps, done, arrive, phone }),
    [tutorial, steps, done, arrive, phone],
  );

  function onEvent(event: EventData) {
    if (event.type === EVENTS.TOOLTIP) {
      const shown = steps[event.index];
      const open = shown !== undefined && !done(stepTick(tutorial, event.index, shown));
      setWaiting(open ? event.index : null);
    }
    if (event.type !== EVENTS.TOUR_END) return;
    void onMenu(false);
    onEnd(event.status === STATUS.SKIPPED ? 'skipped' : 'finished');
  }

  const { Tour, controls, state } = useJoyride({
    steps: joySteps,
    run: true,
    continuous: true,
    initialStepIndex: start,
    tooltipComponent: TourCard,
    options: TOUR_OPTIONS,
    styles: TOUR_STYLES,
    onEvent,
  });

  const current = steps[state.index];
  const showing = current?.kind === 'do' && state.lifecycle === LIFECYCLE.TOOLTIP;
  const ticked = current !== undefined && done(stepTick(tutorial, state.index, current));
  const finished = showing && ticked && waiting === state.index;

  useEffect(() => {
    if (!finished) return;
    const timer = window.setTimeout(() => controls.next(), AUTO_NEXT_MS);
    return () => window.clearTimeout(timer);
  }, [finished, controls]);

  return Tour;
}
