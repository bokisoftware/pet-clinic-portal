import type { Appointment } from '../../../../../api/generated/portal';

export type Props = { appointment: Appointment; open: boolean; onClose: () => void; onSent: () => void };
