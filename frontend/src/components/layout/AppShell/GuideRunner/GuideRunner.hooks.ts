import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { saveDemoTutorial, type Portal, type TutorialState } from '../../../../api/generated';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { aroundId, stepsOf, tutorialById } from '../../../../lib/guide';
import { guideRun, startTutorial, stopTutorial, subscribeGuide } from '../../../../lib/guide.store';
import type { GuideState } from './GuideRunner.types';

export function useGuide(portal: Portal): GuideState {
  const { user } = useAuth();
  const demo = user?.demo === true;
  const manager = user?.role === 'vet' && user.isManager;
  const session = useQuery({ ...getDemoSessionOptions(), enabled: demo });
  const queryClient = useQueryClient();
  const run = useSyncExternalStore(subscribeGuide, guideRun, guideRun);
  const [closed, setClosed] = useState(false);
  const unseen = demo && user !== null && session.data !== undefined && !session.data.tutorial[portal];

  const remember = useCallback(
    async (state: TutorialState) => {
      if (!demo) return;
      await saveDemoTutorial({ path: { portal }, body: { state } }).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
    },
    [demo, portal, queryClient],
  );

  useEffect(() => {
    if (!unseen || closed) return;
    if (run === null) startTutorial(aroundId(portal));
    else if (run.id !== aroundId(portal)) void remember('skipped');
  }, [unseen, closed, run, portal, remember]);

  const running = useMemo(() => {
    const tutorial = run ? tutorialById(run.id) : undefined;
    if (!run || !tutorial || user === null) return null;
    const steps = stepsOf(tutorial, { demo, manager });
    return run.index < steps.length ? { tutorial, steps, index: run.index, run: run.started } : null;
  }, [run, user, demo, manager]);

  const end = useCallback(
    (state: TutorialState) => {
      const id = guideRun()?.id;
      setClosed(true);
      stopTutorial();
      if (id === aroundId(portal)) void remember(state);
    },
    [portal, remember],
  );

  const slug = session.data?.clinicSlug ?? user?.clinicSlug ?? null;
  const place = useMemo(
    () => (slug ? { clinicSlug: slug, clinicId: user?.clinicId ?? null } : null),
    [slug, user?.clinicId],
  );

  return { running, place, end };
}
