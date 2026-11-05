import type { AudienceFilter } from '../../../../api/generated';

export type CountedAudience = { audience: AudienceFilter; key: string };

export type TextFieldName = 'name' | 'subject' | 'ctaLabel' | 'ctaUrl';
