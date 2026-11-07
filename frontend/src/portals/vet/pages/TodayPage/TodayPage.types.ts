import type { Appointment, AppointmentRisk } from '../../../../api/generated';

export type RiskyAppointment = { appointment: Appointment; risk: AppointmentRisk };
