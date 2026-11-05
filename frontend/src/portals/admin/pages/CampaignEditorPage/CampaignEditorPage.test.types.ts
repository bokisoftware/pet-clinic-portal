import type { AudienceFilter } from '../../../../api/generated';

export type PreviewRequest = { clinicId: string | null; audience: AudienceFilter | null };
