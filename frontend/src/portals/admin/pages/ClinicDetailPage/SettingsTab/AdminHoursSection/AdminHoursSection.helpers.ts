import type { Clinic } from '../../../../../../api/generated';
import type { HoursValues } from './AdminHoursSection.types';
import { toValues } from '../../../../../../components/ClinicFormDialog/ClinicFormDialog.helpers';

export function hoursOf(clinic: Clinic): HoursValues {
  return { hours: toValues(clinic).hours };
}
