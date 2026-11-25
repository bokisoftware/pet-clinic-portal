import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { saveDemoTutorial, type Portal, type TutorialState } from '../../../../api/generated';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { onTourRequest, stepsFor } from '../../../../lib/tours';
import { isRunning } from './PortalTour.helpers';
import type { ChosenTour, PortalTourState } from './PortalTour.types';

export function usePortalTour(portal: Portal): PortalTourState {
  const { user } = useAuth();
  const demo = user?.demo === true;
  const session = useQuery({ ...getDemoSessionOptions(), enabled: demo });
  const queryClient = useQueryClient();
  const manager = user?.role === 'vet' && user.isManager;
  const steps = useMemo(() => stepsFor(portal, demo, manager), [portal, demo, manager]);
  const key = `${portal}:${user?.id ?? ''}`;
  const [chosen, setChosen] = useState<ChosenTour | null>(null);
  const unseen = demo && user !== null && session.data !== undefined && !session.data.tutorial[portal];
  const running = isRunning(chosen, key, unseen);

  useEffect(
    () =>
      onTourRequest(
        (requested) =>
          requested === portal && setChosen((last) => ({ key, open: true, run: (last?.run ?? 0) + 1 })),
      ),
    [portal, key],
  );

  async function close(state: TutorialState) {
    setChosen((last) => ({ key, open: false, run: last?.run ?? 0 }));
    if (!demo) return;
    await saveDemoTutorial({ path: { portal }, body: { state } }).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
  }

  return {
    steps,
    running,
    run: chosen?.run ?? 0,
    finish: () => void close('finished'),
    leave: () => void close('skipped'),
  };
}
