import type { DemoRole } from '../../../../api/generated';
import type { SwitchLabel } from './DemoBanner.types';

export const SESSION_REFRESH_MS = 60 * 1000;

export const SWITCH_LABELS: Record<DemoRole, SwitchLabel> = {
  owner: { full: 'View as pet owner', short: 'Owner' },
  vet: { full: 'View as vet', short: 'Vet' },
};
