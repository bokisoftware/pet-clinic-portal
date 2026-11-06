import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';
import { URGENCIES } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export const TriageOutput = Type.Object({
  urgency: EnumOf(URGENCIES),
  note: Type.String({ minLength: 1 }),
});

export type TriageInput = { reason: string; species: string; ageYears: number | null };
export type TriageResult = Static<typeof TriageOutput>;

export const TRIAGE_TIMEOUT_MS = 8000;

export class TriageAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = TRIAGE_TIMEOUT_MS,
  ) {}

  async run(input: TriageInput): Promise<TriageResult> {
    const system = interpolate(loadPrompt(new URL('./triage.md', import.meta.url)), {
      species: input.species,
      age: input.ageYears === null ? 'unknown' : `${input.ageYears} years`,
    });
    const completion = await withDeadline(
      this.provider.complete({
        system,
        messages: [{ role: 'user', content: JSON.stringify({ reason: input.reason }) }],
        json: TriageOutput,
        maxTokens: 400,
        timeoutMs: this.timeoutMs,
      }),
      this.timeoutMs,
    );
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(TriageOutput, raw)) throw new Error('triage answer did not match the expected shape');
    return { urgency: raw.urgency, note: raw.note.trim() };
  }
}

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`triage gave up after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
