import { type Clinic, type CreateClinicBody, type OpeningHours } from '../../api/generated/portal';

export type Day = keyof OpeningHours;

export type HoursValue = { open: boolean; from: string; to: string };

export type ClinicFormValues = {
  slug: string;
  name: string;
  address: string;
  timezone: string;
  hours: Record<Day, HoursValue>;
};

export type Props = {
  open: boolean;
  clinic?: Clinic;
  allowSlug?: boolean;
  onSubmit: (body: CreateClinicBody) => Promise<void>;
  onClose: () => void;
};

export type TextFieldName = 'slug' | 'name' | 'address' | 'timezone';
