import { Type, type Static } from '@sinclair/typebox';
import { aiNotWritten, UpstreamError } from '../../../common/http/errors.js';
import { completeJson } from '../../../common/ai/agent-call.js';
import { isRecord } from '../../../common/ai/json.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export type CampaignPath = { label: string; path: string };

export type AudienceOptions<S extends string> = {
  species: readonly S[];
  noVisitForMonths: readonly number[];
};

export type DraftAudience<S extends string> = {
  species?: S[];
  vaccinationDue?: boolean;
  noVisitForMonths?: number;
  upcomingAppointment?: boolean;
};

export type CampaignDraftInput<S extends string> = {
  clinicName: string;
  goal: string;
  paths: CampaignPath[];
  audience: AudienceOptions<S>;
};

export type CampaignDraft<S extends string> = {
  name: string;
  subject: string;
  body: string;
  ctaLabel: string;
  ctaPath: string;
  audience: DraftAudience<S>;
};

const ModelAudience = Type.Object({
  species: Type.Optional(Type.Array(Type.String())),
  vaccinationDue: Type.Optional(Type.Boolean()),
  noVisitForMonths: Type.Optional(Type.Integer()),
  upcomingAppointment: Type.Optional(Type.Boolean()),
});

const ModelCampaignDraftShape = Type.Object({
  name: Type.String(),
  subject: Type.String(),
  body: Type.String(),
  ctaLabel: Type.String(),
  ctaPath: Type.String(),
  audience: Type.Optional(ModelAudience),
});

const ModelCampaignDraft = Type.Object({
  ...ModelCampaignDraftShape.properties,
  audience: Type.Optional(Type.Unknown()),
});
type ModelCampaignDraft = Static<typeof ModelCampaignDraft>;

export const CAMPAIGN_DRAFT_MAX_TOKENS = 900;
export const CAMPAIGN_DRAFT_TIMEOUT_MS = 30_000;
export const MAX_NAME_CHARS = 80;
export const MAX_SUBJECT_CHARS = 120;
export const MAX_BODY_CHARS = 2000;
export const MAX_CTA_LABEL_CHARS = 40;

function line(text: string, max: number): string {
  return toPlainText(text).replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

function paragraphs(text: string): string {
  return toPlainText(text)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, MAX_BODY_CHARS)
    .trim();
}

export function cleanAudience<S extends string>(raw: unknown, options: AudienceOptions<S>): DraftAudience<S> {
  const audience: DraftAudience<S> = {};
  if (!isRecord(raw)) return audience;
  const given = raw['species'];
  if (Array.isArray(given)) {
    const wanted = new Set(
      given.filter((value) => typeof value === 'string').map((value) => value.trim().toLowerCase()),
    );
    const species = options.species.filter((value) => wanted.has(value));
    if (species.length > 0) audience.species = species;
  }
  const vaccinationDue = raw['vaccinationDue'];
  if (typeof vaccinationDue === 'boolean') audience.vaccinationDue = vaccinationDue;
  const months = raw['noVisitForMonths'];
  if (typeof months === 'number' && options.noVisitForMonths.includes(months))
    audience.noVisitForMonths = months;
  const upcoming = raw['upcomingAppointment'];
  if (typeof upcoming === 'boolean') audience.upcomingAppointment = upcoming;
  return audience;
}

export function cleanDraft<S extends string>(
  raw: ModelCampaignDraft,
  paths: CampaignPath[],
  options: AudienceOptions<S>,
): CampaignDraft<S> {
  const fallback = paths[0]?.path ?? '';
  const ctaPath = paths.some((candidate) => candidate.path === raw.ctaPath.trim())
    ? raw.ctaPath.trim()
    : fallback;
  return {
    name: line(raw.name, MAX_NAME_CHARS),
    subject: line(raw.subject, MAX_SUBJECT_CHARS),
    body: paragraphs(raw.body),
    ctaLabel: line(raw.ctaLabel, MAX_CTA_LABEL_CHARS),
    ctaPath,
    audience: cleanAudience(raw.audience, options),
  };
}

export class CampaignDraftAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run<S extends string>(input: CampaignDraftInput<S>): Promise<CampaignDraft<S>> {
    const raw = await completeJson(
      this.provider,
      {
        prompt: new URL('./campaign-draft.md', import.meta.url),
        vars: { clinicName: input.clinicName },
        message: JSON.stringify({ goal: input.goal, paths: input.paths, audience: input.audience }),
        maxTokens: CAMPAIGN_DRAFT_MAX_TOKENS,
        timeoutMs: CAMPAIGN_DRAFT_TIMEOUT_MS,
      },
      { schema: ModelCampaignDraft, sent: ModelCampaignDraftShape, what: 'a campaign draft' },
    );
    const draft = cleanDraft(raw, input.paths, input.audience);
    if (!draft.name || !draft.subject || !draft.body || !draft.ctaLabel || !draft.ctaPath)
      throw new UpstreamError(aiNotWritten('The campaign draft'), { reason: 'draft is incomplete' });
    return draft;
  }
}
