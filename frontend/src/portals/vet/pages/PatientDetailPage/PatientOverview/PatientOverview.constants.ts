import type { VaccinationStatus } from '../../../lib/patientRecords.types';
import type { Tone } from '../../../../../lib/status.types';

export const UPCOMING_SHOWN = 4;

export const VACCINATION_TONE: Record<VaccinationStatus['state'], Tone> = {
  overdue: 'error',
  due: 'warning',
  current: 'success',
  none: 'neutral',
};
