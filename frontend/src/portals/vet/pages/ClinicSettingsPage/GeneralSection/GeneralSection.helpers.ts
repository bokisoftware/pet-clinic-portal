import type { Clinic, UpdateClinicBody } from '../../../../../api/generated';
import type { Values } from './GeneralSection.types';

export function toValues(clinic: Clinic): Values {
  return { name: clinic.name, address: clinic.address, timezone: clinic.timezone, slug: clinic.slug };
}

export function changedFields(before: Values, after: Values): UpdateClinicBody {
  const patch: UpdateClinicBody = {};
  if (after.name.trim() !== before.name) patch.name = after.name.trim();
  if (after.address.trim() !== before.address) patch.address = after.address.trim();
  if (after.timezone !== before.timezone) patch.timezone = after.timezone;
  if (after.slug !== before.slug) patch.slug = after.slug;
  return patch;
}
