import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';
import { TRIAGE_ACTIONS, URGENCIES } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export const TRIAGE_REASON_CHARS = 120;

export const InboxTriageOutput = Type.Object({
  urgency: EnumOf(URGENCIES),
  reason: Type.String({ minLength: 1 }),
  suggestedAction: EnumOf(TRIAGE_ACTIONS),
});

export type InboxTriageResult = Static<typeof InboxTriageOutput>;

export type InboxTriageInput = {
  pet: { name: string; species: string; ageYears: number | null } | null;
  records: { kind: string; occurredAt: string; data: unknown }[];
  messages: { from: 'owner' | 'clinic'; at: string; body: string }[];
};

export const INBOX_TRIAGE_TIMEOUT_MS = 10_000;

export class InboxTriageAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = INBOX_TRIAGE_TIMEOUT_MS,
  ) {}

  async run(input: InboxTriageInput): Promise<InboxTriageResult> {
    const system = interpolate(loadPrompt(new URL('./inbox-triage.md', import.meta.url)), {
      species: input.pet?.species ?? 'unknown',
      age: input.pet?.ageYears == null ? 'unknown' : `${input.pet.ageYears} years`,
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({ pet: input.pet, records: input.records, conversation: input.messages }),
        },
      ],
      json: InboxTriageOutput,
      maxTokens: 300,
      timeoutMs: this.timeoutMs,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(InboxTriageOutput, raw))
      throw new Error('inbox triage did not match the expected shape');
    const reason = raw.reason.replace(/\s+/g, ' ').trim();
    return {
      urgency: raw.urgency,
      reason: reason.length > TRIAGE_REASON_CHARS ? `${reason.slice(0, TRIAGE_REASON_CHARS - 1)}…` : reason,
      suggestedAction: raw.suggestedAction,
    };
  }
}
