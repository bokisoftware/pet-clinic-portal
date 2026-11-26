import type { AiSettingsScope } from '../../../api/generated';
import type { ScopeNote } from './AiSettingsSection.types';

export const SCOPE_NOTE: Record<AiSettingsScope, ScopeNote> = {
  clinic: {
    can: 'For every vet of the clinic.',
    cannot: 'A clinic manager sets these for every vet of the clinic.',
  },
  personal: {
    can: 'For your account only.',
    cannot: 'These are set for your account.',
  },
};
