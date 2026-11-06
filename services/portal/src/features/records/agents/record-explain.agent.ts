import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';

export type ExplainPet = { name: string; species: string; ageYears: number | null };
export type ExplainRecord = { kind: string; occurredAt: string; data: unknown };

const ModelExplanation = Type.Object({ text: Type.String() });
type ModelExplanation = Static<typeof ModelExplanation>;

export const EXPLAIN_MAX_TOKENS = 600;
export const EXPLAIN_TIMEOUT_MS = 30_000;
const MAX_TEXT = 4000;

export class RecordExplainAgent {
  constructor(private readonly provider: ModelProvider) {}

  async explain(record: ExplainRecord, pet: ExplainPet): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./record-explain.md', import.meta.url)), {
      petName: pet.name,
      species: pet.species,
      age: pet.ageYears === null ? '' : `, ${pet.ageYears} years old`,
    });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify({ pet, record }) }],
      json: ModelExplanation,
      maxTokens: EXPLAIN_MAX_TOKENS,
      timeoutMs: EXPLAIN_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelExplanation, raw))
      throw new UpstreamError('The model returned an explanation in an unexpected shape');
    const text = toPlainText(raw.text).slice(0, MAX_TEXT);
    if (!text) throw new UpstreamError('The model returned an empty explanation');
    return text;
  }
}
