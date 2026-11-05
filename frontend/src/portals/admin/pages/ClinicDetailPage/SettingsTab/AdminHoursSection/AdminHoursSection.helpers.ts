import type { Clinic } from '../../../../../../api/generated';
import { hoursValuesOf } from '../../../../../../lib/openingHours';
import type { HoursValues } from './AdminHoursSection.types';

export function hoursOf(clinic: Clinic): HoursValues {
  return { hours: hoursValuesOf(clinic.openingHours) };
}
