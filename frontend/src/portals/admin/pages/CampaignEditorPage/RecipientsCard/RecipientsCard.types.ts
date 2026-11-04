import type { AudiencePreview } from '../../../../../api/generated/campaigns';

export type Props = {
  preview: AudiencePreview | undefined;
  hint: string | null;
  loading: boolean;
  stale: boolean;
  error: string | null;
};
