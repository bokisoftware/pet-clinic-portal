import { useAuth } from '../../../auth/useAuth';
import { adminPath, ownerPath, vetPath } from '../../../app/paths';
import { AI_SETTINGS_ANCHOR } from './AiBadge.constants';

export function useAiSettingsHref(): string | null {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'vet') return `${vetPath.settings()}#${AI_SETTINGS_ANCHOR}`;
  if (user.role === 'admin') return `${adminPath.settings()}#${AI_SETTINGS_ANCHOR}`;
  return user.clinicSlug ? `${ownerPath.account(user.clinicSlug)}#${AI_SETTINGS_ANCHOR}` : null;
}
