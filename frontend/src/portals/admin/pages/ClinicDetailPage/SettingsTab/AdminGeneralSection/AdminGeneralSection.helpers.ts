import type { Clinic, UpdateClinicBody } from '../../../../../../api/generated';
import type { GeneralValues } from './AdminGeneralSection.types';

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

export function timeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return [];
  }
}
