import { Type, type Static } from '@sinclair/typebox';
import { completeJson } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { URGENCIES } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export const TriageOutput = Type.Object({
  urgency: EnumOf(URGENCIES),
  note: Type.String({ minLength: 1 }),
});

export type TriageInput = { reason: string; species: string; ageYears: number | null };
export type TriageResult = Static<typeof TriageOutput>;

export const TRIAGE_TIMEOUT_MS = 8000;
const TRIAGE_MAX_TOKENS = 400;

export class TriageAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = TRIAGE_TIMEOUT_MS,
  ) {}

  async run(input: TriageInput): Promise<TriageResult> {
    const triage = await withDeadline(
      completeJson(
        this.provider,
        {
          prompt: new URL('./triage.md', import.meta.url),
          vars: {
            species: input.species,
            age: input.ageYears === null ? 'unknown' : `${input.ageYears} years`,
          },
          message: JSON.stringify({ reason: input.reason }),
          maxTokens: TRIAGE_MAX_TOKENS,
          timeoutMs: this.timeoutMs,
        },
        { schema: TriageOutput, what: 'a triage' },
      ),
      this.timeoutMs,
    );
    return { urgency: triage.urgency, note: triage.note.trim() };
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
