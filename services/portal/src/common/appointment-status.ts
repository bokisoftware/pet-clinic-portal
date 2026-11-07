import { APPOINTMENT_STATUSES, type AppointmentStatus } from './vocabulary.js';

export const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function mayMove(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return APPOINTMENT_TRANSITIONS[from].includes(to);
}

export function statusesThatMayMoveTo(next: AppointmentStatus): AppointmentStatus[] {
  return APPOINTMENT_STATUSES.filter((status) => mayMove(status, next));
}

export const OPEN_STATUSES = statusesThatMayMoveTo('cancelled');
