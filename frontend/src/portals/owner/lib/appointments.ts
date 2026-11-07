import type { Appointment } from '../../../api/generated';

export const OWNER_CANCEL_CUTOFF_MS = 2 * 60 * 60 * 1000;

export function isOpenAppointment(appointment: Appointment): boolean {
  return appointment.status === 'requested' || appointment.status === 'confirmed';
}

export function isUpcoming(appointment: Appointment, now: number): boolean {
  return isOpenAppointment(appointment) && Date.parse(appointment.endsAt) > now;
}

export function canOwnerCancel(appointment: Appointment, now: number): boolean {
  return isOpenAppointment(appointment) && Date.parse(appointment.startsAt) - now > OWNER_CANCEL_CUTOFF_MS;
}

export function upcomingAppointments(appointments: Appointment[], now: number): Appointment[] {
  return appointments
    .filter((appointment) => isUpcoming(appointment, now))
    .sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt));
}

export function pastAppointments(appointments: Appointment[], now: number): Appointment[] {
  return appointments
    .filter((appointment) => !isUpcoming(appointment, now))
    .sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));
}
