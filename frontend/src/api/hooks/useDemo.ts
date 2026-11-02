import { useEffect, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aiFallbackUsed, subscribeAiFallback } from '../../lib/aiFallback';
import { api, unwrap } from '../client';
import type { AuthResult } from './useAuthApi';

export type DemoRole = 'vet' | 'owner';
export type TutorialPortal = 'owner' | 'vet' | 'admin';
export type TutorialState = 'finished' | 'skipped';

export const DEMO_SESSION_KEY = ['demo', 'session'] as const;
const SESSION_REFRESH_MS = 60 * 1000;

export function useDemoConfig() {
  return useQuery({
    queryKey: ['demo', 'config'],
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => unwrap(await api.GET('/api/v1/demo/config')),
  });
}

export function useDemoSession(enabled: boolean) {
  const queryClient = useQueryClient();
  const fellBack = useSyncExternalStore(subscribeAiFallback, aiFallbackUsed, aiFallbackUsed);
  useEffect(() => {
    if (fellBack) void queryClient.invalidateQueries({ queryKey: DEMO_SESSION_KEY });
  }, [fellBack, queryClient]);
  return useQuery({
    queryKey: DEMO_SESSION_KEY,
    enabled,
    refetchInterval: SESSION_REFRESH_MS,
    queryFn: async () => unwrap(await api.GET('/api/v1/demo/session')),
  });
}

export async function startDemoRequest(turnstileToken: string | undefined): Promise<AuthResult> {
  const body = turnstileToken === undefined ? {} : { turnstileToken };
  return unwrap(await api.POST('/api/v1/demo/start', { body }));
}

export async function switchDemoRequest(role: DemoRole): Promise<AuthResult> {
  return unwrap(await api.POST('/api/v1/demo/switch', { body: { role } }));
}

export async function saveTutorialRequest(portal: TutorialPortal, state: TutorialState | null) {
  return unwrap(
    await api.PUT('/api/v1/demo/tutorial/{portal}', { params: { path: { portal } }, body: { state } }),
  );
}

export function useScenarioProgress(enabled: boolean) {
  return useQuery({
    queryKey: ['demo', 'scenarios'],
    enabled,
    refetchInterval: 15_000,
    queryFn: async () => unwrap(await api.GET('/api/v1/demo/scenarios')),
  });
}

export const SANDBOX_EVENTS_REFRESH_MS = 3000;

export function useSandboxEvents(enabled: boolean) {
  return useQuery({
    queryKey: ['demo', 'events'],
    enabled,
    refetchInterval: SANDBOX_EVENTS_REFRESH_MS,
    queryFn: async () => unwrap(await api.GET('/api/v1/demo/events')).items,
  });
}
