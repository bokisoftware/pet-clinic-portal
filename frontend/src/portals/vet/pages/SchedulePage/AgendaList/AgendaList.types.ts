import type { Appointment } from '../../../../../api/generated';

export type AgendaDay = { date: string; label: string; isToday: boolean; appointments: Appointment[] };

export type Props = { days: AgendaDay[] };
