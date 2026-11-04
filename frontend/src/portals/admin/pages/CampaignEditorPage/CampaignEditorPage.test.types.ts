import type { AudienceFilter } from '../../../../api/generated/campaigns';

export type PreviewRequest = { clinicId: string | null; audience: AudienceFilter | null };
