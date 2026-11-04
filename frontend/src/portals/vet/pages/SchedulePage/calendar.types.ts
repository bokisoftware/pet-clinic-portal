import type { Appointment } from '../../../../api/generated/portal';

export type View = 'day' | 'week';

export type Scope = 'mine' | 'clinic';

export type PlacedAppointment = {
  appointment: Appointment;
  startMinute: number;
  endMinute: number;
  lane: number;
  lanes: number;
};

export type VisibleRange = { start: number; end: number };
