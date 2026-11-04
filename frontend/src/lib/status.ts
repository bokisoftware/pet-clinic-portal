import type { AppointmentStatus } from '../api/generated/portal';
import type { Tone } from './status.types';

const STATUS_TONE: Record<AppointmentStatus, Tone> = {
  requested: 'warning',
  confirmed: 'primary',
  completed: 'success',
  cancelled: 'neutral',
  no_show: 'error',
};

export function appointmentStatusTone(status: AppointmentStatus): Tone {
  return STATUS_TONE[status];
}

export function appointmentStatusLabel(status: AppointmentStatus): string {
  return status.replace('_', ' ');
}

export function urgencyTone(urgency: string): Tone {
  if (urgency === 'urgent') return 'error';
  if (urgency === 'soon') return 'warning';
  return 'neutral';
}
