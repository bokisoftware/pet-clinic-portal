import { Type } from '@sinclair/typebox';
import { aiNotWritten, UpstreamError } from '../../../common/http/errors.js';
import { answerJson } from '../../../common/ai/agent-call.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export type ExplainPet = { name: string; species: string; ageYears: number | null };
export type ExplainRecord = { kind: string; occurredAt: string; data: unknown };
export type Explanation = { text: string; fallback: boolean };

const ModelExplanation = Type.Object({ text: Type.String() });

export const EXPLAIN_MAX_TOKENS = 600;
export const EXPLAIN_TIMEOUT_MS = 30_000;
const MAX_TEXT = 4000;

export class RecordExplainAgent {
  constructor(private readonly provider: ModelProvider) {}

  async explain(record: ExplainRecord, pet: ExplainPet): Promise<Explanation> {
    const { value: raw, fallback } = await answerJson(
      this.provider,
      {
        prompt: new URL('./record-explain.md', import.meta.url),
        vars: {
          petName: pet.name,
          species: pet.species,
          age: pet.ageYears === null ? '' : `, ${pet.ageYears} years old`,
        },
        message: JSON.stringify({ pet, record }),
        maxTokens: EXPLAIN_MAX_TOKENS,
        timeoutMs: EXPLAIN_TIMEOUT_MS,
      },
      { schema: ModelExplanation, what: 'an explanation' },
    );
    const text = toPlainText(raw.text).slice(0, MAX_TEXT);
    if (!text) throw new UpstreamError(aiNotWritten('The explanation'), { reason: 'empty explanation' });
    return { text, fallback };
  }
}
