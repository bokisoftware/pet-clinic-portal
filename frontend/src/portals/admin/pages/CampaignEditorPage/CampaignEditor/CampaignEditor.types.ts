import type { CampaignResponse, PreviewAudienceData } from '../../../../../api/generated';

export type Props = { campaign?: CampaignResponse | undefined };

export type TextFieldName = 'name' | 'subject' | 'ctaLabel' | 'ctaUrl';

export type PreviewAudienceQuery = NonNullable<PreviewAudienceData['query']>;
