import type { Appointment, Pet } from '../../../../../api/generated';

export type Props = { pet: Pet; appointments: Appointment[]; timeZone: string | undefined };
