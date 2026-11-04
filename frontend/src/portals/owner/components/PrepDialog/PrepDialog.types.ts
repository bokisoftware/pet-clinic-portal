import type { Appointment } from '../../../../api/generated/portal';

export type Props = { appointment: Appointment | null; timeZone: string | undefined; onClose: () => void };
