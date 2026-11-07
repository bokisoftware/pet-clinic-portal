import { useEffect, type RefObject } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { aiFallbackUsed, subscribeAiFallback } from '../../../../lib/aiFallback';
import { SESSION_REFRESH_MS } from './DemoBanner.constants';

export function useDemoSession(demo: boolean) {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      subscribeAiFallback(() => {
        if (aiFallbackUsed()) void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
      }),
    [queryClient],
  );
  return useQuery({ ...getDemoSessionOptions(), enabled: demo, refetchInterval: SESSION_REFRESH_MS });
}

export function usePublishedHeight(root: RefObject<HTMLElement | null>, shown: boolean) {
  useEffect(() => {
    const element = root.current;
    const style = document.documentElement.style;
    if (!element) return;
    const publish = () => style.setProperty('--demo-banner-height', `${element.offsetHeight}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      style.removeProperty('--demo-banner-height');
    };
  }, [root, shown]);
}
