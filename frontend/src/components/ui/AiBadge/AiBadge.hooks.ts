import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AiFeature } from '../../../api/generated';
import {
  getAiSettingsQueryKey,
  updateAiSettingsMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../auth/useAuth';
import { useAiSettings } from '../../../lib/useAiFeature';
import { adminPath, ownerPath, vetPath } from '../../../app/paths';
import { AI_SETTINGS_ANCHOR } from './AiBadge.constants';

export function useAiSettingsHref(): string | null {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'vet') return `${vetPath.settings()}?tab=${AI_SETTINGS_ANCHOR}`;
  if (user.role === 'admin') return `${adminPath.settings()}?tab=${AI_SETTINGS_ANCHOR}`;
  return user.clinicSlug ? `${ownerPath.account(user.clinicSlug)}?tab=${AI_SETTINGS_ANCHOR}` : null;
}

export function useTurnOff(feature: AiFeature): (() => void) | null {
  const settings = useAiSettings();
  const queryClient = useQueryClient();
  const save = useMutation({
    ...updateAiSettingsMutation(),
    onSuccess: (saved) => queryClient.setQueryData(getAiSettingsQueryKey(), saved),
  });
  const loaded = settings.data;
  if (!loaded?.canChange) return null;
  return () => {
    const off = loaded.features.filter((item) => !item.on || item.key === feature).map((item) => item.key);
    save.mutate({ body: { off } });
  };
}
