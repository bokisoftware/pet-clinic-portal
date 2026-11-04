import type { AudienceFilter } from '../../../../api/generated/campaigns';

export type CountedAudience = { audience: AudienceFilter; key: string };

export type TextFieldName = 'name' | 'subject' | 'ctaLabel' | 'ctaUrl';
