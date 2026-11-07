import type { Appointment, StaffMember } from '../../../../api/generated';

export type CalendarWindow = { from: string; to: string; days: string[] };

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

export type ColumnSource = {
  view: View;
  scope: Scope;
  date: string;
  today: string;
  days: string[];
  staff: StaffMember[];
  onDay: (day: string) => Appointment[];
};

export type ScheduleChange = Record<string, string | null>;
