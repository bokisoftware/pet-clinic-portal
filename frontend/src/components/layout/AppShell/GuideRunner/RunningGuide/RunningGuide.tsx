import './RunningGuide.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EVENTS, LIFECYCLE, STATUS, useJoyride, type EventData } from 'react-joyride';
import { useNavigate } from 'react-router';
import { homeFor } from '../../../../../auth/store';
import { useAuth } from '../../../../../auth/useAuth';
import { stepHref, stepTick } from '../../../../../lib/guide';
import { moveTutorial } from '../../../../../lib/guide';
import { markScenarioStep } from '../../../../../lib/scenarios';
import { AUTO_NEXT_MS, NEVER, TARGET_WAIT_MS, TOUR_OPTIONS, TOUR_STYLES } from '../GuideRunner';
import { TourCard } from '../TourCard';
import { joyrideSteps, nextFrame, onPage, settleOn } from './RunningGuide.helpers';
import type { Portal, TutorialState } from '../../../../../api/generated';
import type { GuidePlace, GuideStep, Tutorial } from '../../../../../lib/guide';
import type { ShowMenu } from '../GuideRunner';
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDemoScenarioProgressOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { clientTicks, subscribeScenarios } from '../../../../../lib/scenarios';
import { PROGRESS_REFRESH_MS } from '../GuideRunner';

function useGuideProgress(watch: boolean): (tick: string) => boolean {
  const { user } = useAuth();
  const server = useQuery({
    ...getDemoScenarioProgressOptions(),
    enabled: user?.demo === true,
    refetchInterval: watch ? PROGRESS_REFRESH_MS : false,
  });
  const local = useSyncExternalStore(subscribeScenarios, clientTicks, clientTicks);
  const data = server.data;
  return useCallback((tick: string) => data?.[tick] === true || local[tick] === true, [data, local]);
}

export type Props = {
  tutorial: Tutorial;
  steps: GuideStep[];
  start: number;
  portal: Portal;
  place: GuidePlace | null;
  onMenu: ShowMenu;
  onEnd: (state: TutorialState) => void;
};

export type StepData = { kind: 'show' | 'do'; tick: string; done: boolean };

type Arrive = (index: number) => Promise<void>;

export type StepSource = {
  tutorial: Tutorial;
  steps: GuideStep[];
  done: (tick: string) => boolean;
  arrive: Arrive;
  missing: ReadonlySet<number>;
};

export function RunningGuide({ tutorial, steps, start, portal, place, onMenu, onEnd }: Props) {
  const navigate = useNavigate();
  const { switchDemo } = useAuth();
  const done = useGuideProgress(steps.some((step) => step.kind === 'do'));
  const [waiting, setWaiting] = useState<number | null>(null);
  const [missing, setMissing] = useState<ReadonlySet<number>>(() => new Set());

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
      const moved = href !== null && !onPage(href, step.under === true);
      if (moved) void navigate(href);
      await onMenu(step.inMenu === true);
      const pointed = step.kind === 'do' ? undefined : step.target;
      if (pointed !== undefined && !(await settleOn(pointed, TARGET_WAIT_MS, moved))) {
        setMissing((known) => new Set(known).add(index));
        await nextFrame();
      }
      if (step.kind !== 'do' && step.tick === undefined) markScenarioStep(stepTick(tutorial, index, step));
    },
    [steps, portal, place, tutorial, switchDemo, navigate, onMenu],
  );

  const joySteps = useMemo(
    () => joyrideSteps({ tutorial, steps, done, arrive, missing }),
    [tutorial, steps, done, arrive, missing],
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
