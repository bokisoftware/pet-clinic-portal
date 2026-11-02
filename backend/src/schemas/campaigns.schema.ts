import { Type } from '@sinclair/typebox';
import { Id } from './common.schema.js';

export const CampaignDraftBody = Type.Object(
  { clinicId: Id, goal: Type.String({ minLength: 1, maxLength: 300, pattern: '\\S' }) },
  { additionalProperties: false },
);

export const CampaignDraftResponse = Type.Object(
  {
    name: Type.String(),
    subject: Type.String(),
    body: Type.String(),
    ctaLabel: Type.String(),
    ctaPath: Type.String(),
  },
  { $id: 'CampaignDraft' },
);
