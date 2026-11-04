import type { Clinic, UpdateClinicBody } from '../../../../../../api/generated/portal';

export type GeneralValues = { name: string; slug: string; address: string; timezone: string };

export const GENERAL_FIELDS = ['name', 'slug', 'address', 'timezone'] as const;

export function generalValuesOf(clinic: Clinic): GeneralValues {
  return { name: clinic.name, slug: clinic.slug, address: clinic.address, timezone: clinic.timezone };
}

export function toGeneralInput(values: GeneralValues): UpdateClinicBody {
  return {
    name: values.name.trim(),
    slug: values.slug.trim().toLowerCase(),
    address: values.address.trim(),
    timezone: values.timezone.trim(),
  };
}

export function isGeneralField(path: string): path is (typeof GENERAL_FIELDS)[number] {
  return (GENERAL_FIELDS as readonly string[]).includes(path);
}

export function timeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return [];
  }
}
