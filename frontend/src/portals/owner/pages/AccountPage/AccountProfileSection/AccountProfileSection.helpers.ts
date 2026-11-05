import type { Me, UpdateMeBody } from '../../../../../api/generated';
import type { Values } from './AccountProfileSection.types';

export function valuesOf(profile: Me): Values {
  return { displayName: profile.displayName, phone: profile.phone ?? '' };
}

export function toProfileInput(values: Values): UpdateMeBody {
  return { displayName: values.displayName.trim(), phone: values.phone.trim() };
}
