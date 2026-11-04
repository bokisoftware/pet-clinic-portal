import type { Meta } from '../../../api/generated/portal';

export const BOOKING_STEPS = ['Pet', 'Vet', 'Time', 'Reason', 'Review'] as const;

export function durationFrom(value: string | null, meta: Meta): number {
  const minutes = Number(value);
  return meta.appointmentDurations.includes(minutes) ? minutes : meta.defaultAppointmentDuration;
}
