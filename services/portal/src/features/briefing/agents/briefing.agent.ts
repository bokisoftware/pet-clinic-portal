import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';
import { TONES, type Tone } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export type BriefingTone = Tone;
export type BriefingFact = { id: string; label: string; value: string; tone: BriefingTone };
export type BriefingItem = { text: string; facts: string[]; tone: BriefingTone };
export type BriefingDraft = { headline: string; items: BriefingItem[] };

const Tone = EnumOf(TONES);
const ModelBriefing = Type.Object({
  headline: Type.String(),
  items: Type.Array(Type.Object({ text: Type.String(), facts: Type.Array(Type.String()), tone: Tone })),
});
type ModelBriefing = Static<typeof ModelBriefing>;

export const BRIEFING_MAX_TOKENS = 2000;
export const BRIEFING_TIMEOUT_MS = 45_000;
const MAX_ITEMS = 5;

export function groundedItems(raw: ModelBriefing, facts: readonly BriefingFact[]): BriefingItem[] {
  const known = new Set(facts.map((fact) => fact.id));
  return raw.items
    .map((item) => ({
      text: toPlainText(item.text),
      facts: [...new Set(item.facts.filter((id) => known.has(id)))],
      tone: item.tone,
    }))
    .filter((item) => item.text && item.facts.length > 0)
    .slice(0, MAX_ITEMS);
}

export class BriefingAgent {
  constructor(private readonly provider: ModelProvider) {}

  async write(clinicName: string, facts: readonly BriefingFact[]): Promise<BriefingDraft> {
    const completion = await this.provider.complete({
      system: interpolate(loadPrompt(new URL('./admin-briefing.md', import.meta.url)), { clinicName }),
      messages: [
        {
          role: 'user',
          content: JSON.stringify(
            facts.map((fact) => ({ id: fact.id, label: fact.label, value: fact.value })),
          ),
        },
      ],
      json: ModelBriefing,
      maxTokens: BRIEFING_MAX_TOKENS,
      timeoutMs: BRIEFING_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelBriefing, raw))
      throw new UpstreamError('The model returned a briefing in an unexpected shape');
    const items = groundedItems(raw, facts);
    const headline = toPlainText(raw.headline);
    if (!headline || items.length === 0)
      throw new UpstreamError('The model returned a briefing without grounded points');
    return { headline, items };
  }
}
