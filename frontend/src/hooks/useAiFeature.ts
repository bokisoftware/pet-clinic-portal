import { useQuery } from '@tanstack/react-query';
import type { AiFeature } from '../api/generated';
import { getAiSettingsOptions } from '../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../auth/useAuth';

const STALE_MS = 60_000;

export function useAiSettings() {
  const { status } = useAuth();
  return useQuery({ ...getAiSettingsOptions(), enabled: status === 'authenticated', staleTime: STALE_MS });
}

export function useAiFeature(feature: AiFeature): boolean {
  const settings = useAiSettings();
  const found = settings.data?.features.find((item) => item.key === feature);
  return found?.on ?? !settings.isLoading;
}
