import type { UseFormReturn } from 'react-hook-form';
import type { Pet, StaffMember } from '../../../../../api/generated';
import type { BookingValues } from '../../../../../lib/booking.types';

export type Props = {
  step: number;
  form: UseFormReturn<BookingValues>;
  values: BookingValues;
  pets: Pet[];
  staff: StaffMember[];
  clinicSlug: string;
  timeZone: string | undefined;
  onEdit: (step: number) => void;
};
