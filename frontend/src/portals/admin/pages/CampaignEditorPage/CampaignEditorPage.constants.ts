import '../../../../lib/zodMessages';
import { PetSpecies } from '../../../../api/generated';
import { zCreateCampaignRequest } from '../../../../api/generated/zod.gen';
import type { TriState, FieldKey } from './CampaignEditorPage.types';

const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other pets',
};

const { shape } = zCreateCampaignRequest;

export const SPECIES = Object.values(PetSpecies).map((value) => ({ value, label: SPECIES_LABEL[value] }));

export const NO_VISIT_MONTHS = ['3', '6', '12', '24'];

export const TRI_STATES: readonly TriState[] = ['any', 'yes', 'no'];

export const FIELD_KEYS: readonly FieldKey[] = [
  'clinicId',
  'name',
  'audience',
  'channels',
  'subject',
  'body',
  'ctaLabel',
  'ctaUrl',
  'scheduledAt',
];

export const MAX_SCHEDULE_DAYS = 90;

export const MAX_LENGTH = {
  name: shape.name.unwrap().maxLength ?? undefined,
  subject: shape.subject.unwrap().maxLength ?? undefined,
  body: shape.body.unwrap().maxLength ?? undefined,
  ctaLabel: shape.ctaLabel.unwrap().maxLength ?? undefined,
  ctaUrl: shape.ctaUrl.unwrap().maxLength ?? undefined,
};

export const MAX_GOAL_LENGTH = 300;
