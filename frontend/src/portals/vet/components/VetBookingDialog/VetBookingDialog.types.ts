import type { Appointment, Patient } from '../../../../api/generated/portal';

export type Props = {
  open: boolean;
  patient?: Patient | undefined;
  date?: string | undefined;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
};

export type Errors = Partial<Record<'patient' | 'slot' | 'reason' | 'root', string | undefined>>;
