import { useCallback, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDemoScenarioProgressOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../../auth/useAuth';
import { clientTicks, subscribeScenarios } from '../../../../../lib/scenarios';
import { PROGRESS_REFRESH_MS } from '../GuideRunner.constants';

export function useGuideProgress(watch: boolean): (tick: string) => boolean {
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
