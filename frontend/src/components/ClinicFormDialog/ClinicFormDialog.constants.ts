import { WEEKDAYS_NINE_TO_FIVE } from '../../lib/openingHours';
import type { ClinicFormValues } from './ClinicFormDialog.types';

export const NEW_CLINIC: ClinicFormValues = {
  slug: '',
  name: '',
  address: '',
  timezone: 'Europe/Berlin',
  hours: WEEKDAYS_NINE_TO_FIVE,
};

export const TEXT_FIELDS = ['slug', 'name', 'address', 'timezone'] as const;
