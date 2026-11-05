import type { Appointment } from '../../../../../api/generated';

export type Props = { appointment: Appointment; open: boolean; onClose: () => void; onSent: () => void };
