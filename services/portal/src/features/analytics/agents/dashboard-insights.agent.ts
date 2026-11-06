import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';
import { TONES, type Tone } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export type InsightTone = Tone;
export type FigureFacts = { id: string; label: string; facts: string };
export type InsightFinding = { headline: string; text: string; figure: string; tone: InsightTone };
export type InsightDraft = { findings: InsightFinding[]; followUps: string[] };
export type InsightRequest = { scope: string; periodLabel: string; figures: readonly FigureFacts[] };

const ToneSchema = EnumOf(TONES);
const ModelInsights = Type.Object({
  findings: Type.Array(
    Type.Object({ headline: Type.String(), text: Type.String(), figure: Type.String(), tone: ToneSchema }),
  ),
  followUps: Type.Optional(Type.Array(Type.String())),
});
type ModelInsights = Static<typeof ModelInsights>;

export const INSIGHTS_MAX_TOKENS = 2000;
export const INSIGHTS_TIMEOUT_MS = 45_000;
const MAX_FINDINGS = 6;
const MAX_FOLLOW_UPS = 2;
const MAX_HEADLINE = 90;
const MAX_TEXT = 400;
const MAX_QUESTION = 200;

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

export function numbersIn(text: string): Set<string> {
  return new Set((text.match(NUMBER) ?? []).map((token) => String(Number(token.replace(/,/g, '')))));
}

export function onlyKnownNumbers(text: string, allowed: ReadonlySet<string>): boolean {
  return [...numbersIn(text)].every((n) => allowed.has(n));
}

export function groundedFindings(
  raw: ModelInsights,
  figures: readonly FigureFacts[],
  periodLabel: string,
): InsightFinding[] {
  const byId = new Map(figures.map((figure) => [figure.id, figure]));
  const period = numbersIn(periodLabel);
  const seen = new Set<string>();
  const findings: InsightFinding[] = [];
  for (const item of raw.findings) {
    const figure = byId.get(item.figure.trim());
    const headline = toPlainText(item.headline).replace(/\s+/g, ' ');
    const text = toPlainText(item.text).replace(/\s+/g, ' ');
    if (!figure || !headline || !text) continue;
    if (headline.length > MAX_HEADLINE || text.length > MAX_TEXT) continue;
    const allowed = new Set([...numbersIn(figure.facts), ...period]);
    if (!onlyKnownNumbers(`${headline} ${text}`, allowed)) continue;
    if (seen.has(headline.toLowerCase())) continue;
    seen.add(headline.toLowerCase());
    findings.push({ headline, text, figure: figure.id, tone: item.tone });
  }
  return findings.slice(0, MAX_FINDINGS);
}

export function cleanFollowUps(raw: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (const question of raw ?? []) {
    const text = toPlainText(question).replace(/\s+/g, ' ');
    if (!text || text.length > MAX_QUESTION || out.includes(text)) continue;
    out.push(text);
  }
  return out.slice(0, MAX_FOLLOW_UPS);
}

export class DashboardInsightsAgent {
  constructor(private readonly provider: ModelProvider) {}

  async analyse(request: InsightRequest): Promise<InsightDraft> {
    const completion = await this.provider.complete({
      system: interpolate(loadPrompt(new URL('./dashboard-insights.md', import.meta.url)), {
        scope: request.scope,
        period: request.periodLabel,
      }),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            scope: request.scope,
            period: request.periodLabel,
            figures: request.figures,
          }),
        },
      ],
      json: ModelInsights,
      maxTokens: INSIGHTS_MAX_TOKENS,
      timeoutMs: INSIGHTS_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelInsights, raw))
      throw new UpstreamError('The model returned an analysis in an unexpected shape');
    const findings = groundedFindings(raw, request.figures, request.periodLabel);
    if (findings.length === 0)
      throw new UpstreamError('The model returned an analysis without grounded findings');
    return { findings, followUps: cleanFollowUps(raw.followUps) };
  }
}
