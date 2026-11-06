import { Type } from '@sinclair/typebox';
import { Id } from '../../common/schema.js';
import { SpeciesSchema } from '../pets/pets.schema.js';

export const CampaignDraftBody = Type.Object(
  { clinicId: Id, goal: Type.String({ minLength: 1, maxLength: 300, pattern: '\\S' }) },
  { additionalProperties: false, title: 'DraftCampaignBody' },
);

export const CampaignDraftResponse = Type.Object(
  {
    name: Type.String(),
    subject: Type.String(),
    body: Type.String(),
    ctaLabel: Type.String(),
    ctaPath: Type.String(),
    audience: Type.Object(
      {
        species: Type.Optional(Type.Array(SpeciesSchema)),
        vaccinationDue: Type.Optional(Type.Boolean()),
        noVisitForMonths: Type.Optional(Type.Integer()),
        upcomingAppointment: Type.Optional(Type.Boolean()),
      },
      { title: 'CampaignDraftAudience' },
    ),
  },
  { title: 'CampaignDraft' },
);
