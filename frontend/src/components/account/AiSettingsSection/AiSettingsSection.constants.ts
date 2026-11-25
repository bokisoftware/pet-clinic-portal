import type { AiSettingsScope } from '../../../api/generated';
import type { ScopeNote } from './AiSettingsSection.types';

export const SCOPE_NOTE: Record<AiSettingsScope, ScopeNote> = {
  clinic: {
    can: 'These switches apply to every vet of the clinic. A feature that is off disappears from the portal.',
    cannot: 'A clinic manager sets these for every vet of the clinic.',
  },
  personal: {
    can: 'These switches apply to your account only. A feature that is off disappears from your portal.',
    cannot: 'These are set for your account.',
  },
};
