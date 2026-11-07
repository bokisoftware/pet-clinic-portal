import type { Appointment, Patient } from '../../../../api/generated';

export type Props = {
  open: boolean;
  patient?: Patient | undefined;
  date?: string | undefined;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
};

export type BookingSetup = { slug: string; timeZone: string | undefined; today: string; duration: number };
