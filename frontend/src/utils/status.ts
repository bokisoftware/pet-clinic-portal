import type { AppointmentStatus, Pet } from '../api/generated';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

export type StatusDotProps = { label: string; tone: Tone };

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

export function activeStatus(active: boolean): StatusDotProps {
  return active ? { label: 'active', tone: 'success' } : { label: 'inactive', tone: 'neutral' };
}

export function petStatus(pet: Pick<Pet, 'archivedAt'>): StatusDotProps {
  return pet.archivedAt ? { label: 'archived', tone: 'neutral' } : { label: 'active', tone: 'success' };
}
