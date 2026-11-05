import {
  type AudienceFilter,
  type CampaignResponse,
  type CreateCampaignRequest,
  type UpdateCampaignRequest,
  PetSpecies,
  type FieldError,
} from '../../../../api/generated';
import { zCreateCampaignRequest } from '../../../../api/generated/zod.gen';
import '../../../../lib/zodMessages';
import type {
  TriState,
  CampaignFormValues,
  FieldKey,
  FieldErrors,
  AudienceValues,
  ScheduleBounds,
} from './campaignForm.types';

const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other pets',
};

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

const CAMPAIGN_FORM = zCreateCampaignRequest.superRefine((body, ctx) => {
  if (!body.channels?.inApp && !body.channels?.email)
    ctx.addIssue({ code: 'custom', path: ['channels'], message: 'Choose in-app, email or both.' });
  if (body.ctaLabel && !body.ctaUrl)
    ctx.addIssue({ code: 'custom', path: ['ctaUrl'], message: 'A button needs a link.' });
  if (body.ctaUrl && !body.ctaLabel)
    ctx.addIssue({ code: 'custom', path: ['ctaLabel'], message: 'A button needs a label.' });
});

const { shape } = zCreateCampaignRequest;

export const MAX_LENGTH = {
  name: shape.name.unwrap().maxLength ?? undefined,
  subject: shape.subject.unwrap().maxLength ?? undefined,
  body: shape.body.unwrap().maxLength ?? undefined,
  ctaLabel: shape.ctaLabel.unwrap().maxLength ?? undefined,
  ctaUrl: shape.ctaUrl.unwrap().maxLength ?? undefined,
};
export const MAX_GOAL_LENGTH = 300;

export function emptyValues(clinicId: string): CampaignFormValues {
  return {
    clinicId,
    name: '',
    species: [],
    vaccinationDue: 'any',
    noVisitForMonths: '',
    upcomingAppointment: 'any',
    inApp: true,
    email: true,
    subject: '',
    body: '',
    ctaLabel: '',
    ctaUrl: '',
  };
}

function triOf(value: boolean | null | undefined): TriState {
  if (value === true) return 'yes';
  if (value === false) return 'no';
  return 'any';
}

function boolOf(value: TriState): boolean | undefined {
  if (value === 'yes') return true;
  if (value === 'no') return false;
  return undefined;
}

export function valuesOf(campaign: CampaignResponse): CampaignFormValues {
  return {
    clinicId: campaign.clinicId,
    name: campaign.name,
    ...audienceValues(campaign.audience),
    inApp: campaign.channels.inApp,
    email: campaign.channels.email,
    subject: campaign.subject,
    body: campaign.body,
    ctaLabel: campaign.ctaLabel ?? '',
    ctaUrl: campaign.ctaUrl ?? '',
  };
}

export function audienceValues(audience: AudienceFilter): AudienceValues {
  return {
    species: SPECIES.map((s) => s.value).filter((value) => audience.species?.includes(value)),
    vaccinationDue: triOf(audience.vaccinationDue),
    noVisitForMonths:
      audience.noVisitForMonths === null || audience.noVisitForMonths === undefined
        ? ''
        : String(audience.noVisitForMonths),
    upcomingAppointment: triOf(audience.upcomingAppointment),
  };
}

export function audienceOf(values: CampaignFormValues): AudienceFilter {
  const audience: AudienceFilter = {};
  const species = SPECIES.map((s) => s.value).filter((value) => values.species.includes(value));
  if (species.length > 0) audience.species = species;
  const vaccinationDue = boolOf(values.vaccinationDue);
  if (vaccinationDue !== undefined) audience.vaccinationDue = vaccinationDue;
  if (values.noVisitForMonths !== '') audience.noVisitForMonths = Number(values.noVisitForMonths);
  const upcomingAppointment = boolOf(values.upcomingAppointment);
  if (upcomingAppointment !== undefined) audience.upcomingAppointment = upcomingAppointment;
  return audience;
}

export function audienceKey(audience: AudienceFilter): string {
  return JSON.stringify([
    [...(audience.species ?? [])].sort(),
    audience.vaccinationDue ?? null,
    audience.noVisitForMonths ?? null,
    audience.upcomingAppointment ?? null,
  ]);
}

export function createInput(values: CampaignFormValues, withClinic: boolean): CreateCampaignRequest {
  return {
    clinicId: withClinic ? values.clinicId : null,
    name: values.name.trim(),
    audience: audienceOf(values),
    channels: { inApp: values.inApp, email: values.email },
    subject: values.subject.trim(),
    body: values.body.trim(),
    ctaLabel: values.ctaLabel.trim() || null,
    ctaUrl: values.ctaUrl.trim() || null,
  };
}

export function updateInput(values: CampaignFormValues): UpdateCampaignRequest {
  return {
    name: values.name.trim(),
    audience: audienceOf(values),
    channels: { inApp: values.inApp, email: values.email },
    subject: values.subject.trim(),
    body: values.body.trim(),
    ctaLabel: values.ctaLabel.trim(),
    ctaUrl: values.ctaUrl.trim(),
  };
}

export function audienceInput(audience: AudienceFilter): UpdateCampaignRequest {
  return {
    name: null,
    audience,
    channels: null,
    subject: null,
    body: null,
    ctaLabel: null,
    ctaUrl: null,
  };
}

const CONTENT_KEYS: (keyof CampaignFormValues)[] = [
  'name',
  'inApp',
  'email',
  'subject',
  'body',
  'ctaLabel',
  'ctaUrl',
];

export function contentChanged(values: CampaignFormValues, saved: CampaignFormValues): boolean {
  return CONTENT_KEYS.some((key) => {
    const a = values[key];
    const b = saved[key];
    return typeof a === 'string' && typeof b === 'string' ? a.trim() !== b.trim() : a !== b;
  });
}

export function changed(values: CampaignFormValues, saved: CampaignFormValues): boolean {
  return contentChanged(values, saved) || audienceKey(audienceOf(values)) !== audienceKey(audienceOf(saved));
}

const SERVER_FIELDS: Record<string, FieldKey> = {
  clinicId: 'clinicId',
  name: 'name',
  'audience.species': 'audience',
  'audience.noVisitForMonths': 'audience',
  audience: 'audience',
  channels: 'channels',
  subject: 'subject',
  body: 'body',
  ctaLabel: 'ctaLabel',
  ctaUrl: 'ctaUrl',
  scheduledAt: 'scheduledAt',
};

export function validate(values: CampaignFormValues, needsClinic: boolean): FieldErrors {
  const issues = CAMPAIGN_FORM.safeParse(createInput(values, needsClinic)).error?.issues ?? [];
  return fieldErrorsFrom(
    issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message })),
  );
}

export function fieldErrorsFrom(details: FieldError[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const detail of details) {
    const key = SERVER_FIELDS[detail.path];
    if (key && errors[key] === undefined) errors[key] = detail.message;
  }
  return errors;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function localInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function scheduleBounds(now: Date): ScheduleBounds {
  const max = new Date(now.getTime() + MAX_SCHEDULE_DAYS * 24 * 60 * 60 * 1000);
  return { min: localInput(now), max: localInput(max) };
}

export function defaultScheduleInput(now: Date): string {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  return localInput(tomorrow);
}

export function scheduleError(value: string, now: Date): string | null {
  const at = new Date(value);
  if (!value || Number.isNaN(at.getTime())) return 'Pick a date and time.';
  if (at.getTime() <= now.getTime()) return 'Pick a time in the future.';
  if (at.getTime() - now.getTime() > MAX_SCHEDULE_DAYS * 24 * 60 * 60 * 1000)
    return `Pick a time within ${MAX_SCHEDULE_DAYS} days.`;
  return null;
}
