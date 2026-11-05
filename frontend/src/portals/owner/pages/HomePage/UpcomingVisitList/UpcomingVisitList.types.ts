import type { Appointment } from '../../../../../api/generated';

export type Props = { appointments: Appointment[]; timeZone: string | undefined };
