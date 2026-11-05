import type { TriState, AudienceValues } from '../CampaignEditorPage.types';

export type Props = {
  values: AudienceValues;
  onChange: (patch: Partial<AudienceValues>) => void;
  error?: string | undefined;
};

export type TriStateOption = { value: TriState; label: string };
