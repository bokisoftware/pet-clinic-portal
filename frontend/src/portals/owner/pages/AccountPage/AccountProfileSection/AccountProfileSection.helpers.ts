import type { Me } from '../../../../../api/generated';
import type { Values } from './AccountProfileSection.types';

export function valuesOf(profile: Me): Values {
  return { displayName: profile.displayName, phone: profile.phone ?? '' };
}
