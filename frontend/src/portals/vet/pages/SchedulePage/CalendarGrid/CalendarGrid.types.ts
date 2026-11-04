import type { AppointmentRisk } from '../../../../../api/generated/insights';
import type { Appointment, OpeningHours } from '../../../../../api/generated/portal';

export type CalendarColumn = {
  key: string;
  title: string;
  subtitle?: string | undefined;
  date: string;
  isToday: boolean;
  appointments: Appointment[];
  dayTestId: boolean;
};

export type Props = {
  columns: CalendarColumn[];
  hours: OpeningHours | undefined;
  timeZone: string | undefined;
  risks: Map<string, AppointmentRisk> | undefined;
  showVet: boolean;
  dayTestIdOnGrid?: string | undefined;
};
