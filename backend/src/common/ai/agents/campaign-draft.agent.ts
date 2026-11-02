import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../errors.js';
import { toPlainText } from '../plain-text.js';
import { interpolate, loadPrompt } from '../prompt.js';
import type { ModelProvider } from '../provider.js';
import { parseJson } from './json.js';

export type CampaignPath = { label: string; path: string };

export type CampaignDraftInput = { clinicName: string; goal: string; paths: CampaignPath[] };

export type CampaignDraft = {
  name: string;
  subject: string;
  body: string;
  ctaLabel: string;
  ctaPath: string;
};

const ModelCampaignDraft = Type.Object({
  name: Type.String(),
  subject: Type.String(),
  body: Type.String(),
  ctaLabel: Type.String(),
  ctaPath: Type.String(),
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

export function cleanDraft(raw: ModelCampaignDraft, paths: CampaignPath[]): CampaignDraft {
  const fallback = paths[0]?.path ?? '';
  const ctaPath = paths.some((p) => p.path === raw.ctaPath.trim()) ? raw.ctaPath.trim() : fallback;
  return {
    name: line(raw.name, MAX_NAME_CHARS),
    subject: line(raw.subject, MAX_SUBJECT_CHARS),
    body: paragraphs(raw.body),
    ctaLabel: line(raw.ctaLabel, MAX_CTA_LABEL_CHARS),
    ctaPath,
  };
}

export class CampaignDraftAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: CampaignDraftInput): Promise<CampaignDraft> {
    const system = interpolate(loadPrompt('campaign-draft'), { clinicName: input.clinicName });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify({ goal: input.goal, paths: input.paths }) }],
      json: ModelCampaignDraft,
      maxTokens: CAMPAIGN_DRAFT_MAX_TOKENS,
      timeoutMs: CAMPAIGN_DRAFT_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelCampaignDraft, raw))
      throw new UpstreamError('The model returned a campaign draft in an unexpected shape');
    const draft = cleanDraft(raw, input.paths);
    if (!draft.name || !draft.subject || !draft.body || !draft.ctaLabel || !draft.ctaPath)
      throw new UpstreamError('The model returned an incomplete campaign draft');
    return draft;
  }
}
