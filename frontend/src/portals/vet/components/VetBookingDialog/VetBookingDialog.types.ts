import type { Appointment, Patient } from '../../../../api/generated';

export type Props = {
  open: boolean;
  patient?: Patient | undefined;
  date?: string | undefined;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
};

export type Errors = Partial<Record<'patient' | 'slot' | 'reason', string | undefined>>;

export type BookingField = { field: keyof Errors; message?: string };
