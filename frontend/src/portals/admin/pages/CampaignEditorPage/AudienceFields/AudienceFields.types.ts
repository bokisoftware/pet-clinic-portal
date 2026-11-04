import type { AudienceValues } from '../campaignForm.types';

export type Props = {
  values: AudienceValues;
  onChange: (patch: Partial<AudienceValues>) => void;
  error?: string | undefined;
};
