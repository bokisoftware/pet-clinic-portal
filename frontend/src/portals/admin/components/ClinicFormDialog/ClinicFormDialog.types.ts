import type { Clinic } from '../../../../api/generated';
import type { HoursValues } from '../../../../lib/openingHours.types';

export type ClinicFormValues = {
  slug: string;
  name: string;
  address: string;
  timezone: string;
  hours: HoursValues;
};

export type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (clinic: Clinic) => void;
};

export type TextFieldName = 'slug' | 'name' | 'address' | 'timezone';
