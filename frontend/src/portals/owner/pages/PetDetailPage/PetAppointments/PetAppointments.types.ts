import type { Appointment, Pet } from '../../../../../api/generated/portal';

export type Props = { pet: Pet; appointments: Appointment[]; timeZone: string | undefined };
