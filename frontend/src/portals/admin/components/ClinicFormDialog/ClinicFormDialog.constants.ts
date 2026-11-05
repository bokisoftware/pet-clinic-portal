import { zCreateClinicBody } from '../../../../api/generated/zod.gen';
import { OPENING_HOURS_FORM, WEEKDAYS_NINE_TO_FIVE } from '../../../../lib/openingHours';
import type { ClinicFormValues } from './ClinicFormDialog.types';

export const NEW_CLINIC: ClinicFormValues = {
  slug: '',
  name: '',
  address: '',
  timezone: 'Europe/Berlin',
  hours: WEEKDAYS_NINE_TO_FIVE,
};

export const TEXT_FIELDS = ['slug', 'name', 'address', 'timezone'] as const;

export const CLINIC_FORM = zCreateClinicBody.extend({ openingHours: OPENING_HOURS_FORM });
