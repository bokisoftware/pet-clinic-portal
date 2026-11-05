import type { Appointment } from '../../../../api/generated';

export type Props = { appointment: Appointment | null; timeZone: string | undefined; onClose: () => void };
