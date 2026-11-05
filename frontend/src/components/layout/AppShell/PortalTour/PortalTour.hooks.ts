import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { saveDemoTutorial, type Portal, type TutorialState } from '../../../../api/generated';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { onTourRequest, stepsFor } from '../../../../lib/tours';
import { currentStep } from './PortalTour.helpers';
import type { ChosenStep, PortalTourState } from './PortalTour.types';

export function usePortalTour(portal: Portal): PortalTourState {
  const { user } = useAuth();
  const demo = user?.demo === true;
  const session = useQuery({ ...getDemoSessionOptions(), enabled: demo });
  const queryClient = useQueryClient();
  const manager = user?.role === 'vet' && user.isManager;
  const steps = useMemo(() => stepsFor(portal, demo, manager), [portal, demo, manager]);
  const key = `${portal}:${user?.id ?? ''}`;
  const [chosen, setChosen] = useState<ChosenStep | null>(null);
  const unseen = demo && user !== null && session.data !== undefined && !session.data.tutorial[portal];
  const index = currentStep(chosen, key, unseen);

  useEffect(
    () => onTourRequest((requested) => requested === portal && setChosen({ key, index: 0 })),
    [portal, key],
  );

  async function close(state: TutorialState) {
    setChosen({ key, index: null });
    if (!demo) return;
    await saveDemoTutorial({ path: { portal }, body: { state } }).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
  }

  return {
    steps,
    index,
    step: index === null ? undefined : steps[index],
    show: (next) => setChosen({ key, index: next }),
    finish: () => void close('finished'),
    skip: () => void close('skipped'),
  };
}
