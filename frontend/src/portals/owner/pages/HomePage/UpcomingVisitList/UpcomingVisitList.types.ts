import type { Appointment } from '../../../../../api/generated/portal';

export type Props = { appointments: Appointment[]; timeZone: string | undefined };
