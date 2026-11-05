import type { VaccinationState } from '../../lib/vaccinations.types';
import type { Tone } from '../../../../lib/status.types';

export const STATE_LABEL: Record<VaccinationState, string> = {
  overdue: 'Overdue',
  due: 'Due soon',
  current: 'Up to date',
};

export const STATE_TONE: Record<VaccinationState, Tone> = {
  overdue: 'error',
  due: 'warning',
  current: 'success',
};
