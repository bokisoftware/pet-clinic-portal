import { Type } from '@sinclair/typebox';
import { completeJson } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { ConversationTriage } from '../../../common/triage.js';

export const TRIAGE_REASON_CHARS = 120;

export const InboxTriageOutput = Type.Object({
  ...ConversationTriage.properties,
  reason: Type.String({ minLength: 1 }),
});

export type InboxTriageResult = ConversationTriage;

export type InboxTriageInput = {
  pet: { name: string; species: string; ageYears: number | null } | null;
  records: { kind: string; occurredAt: string; data: unknown }[];
  messages: { from: 'owner' | 'clinic'; at: string; body: string }[];
};

export const INBOX_TRIAGE_TIMEOUT_MS = 10_000;
const INBOX_TRIAGE_MAX_TOKENS = 300;

export class InboxTriageAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = INBOX_TRIAGE_TIMEOUT_MS,
  ) {}

  async run(input: InboxTriageInput): Promise<InboxTriageResult> {
    const raw = await completeJson(
      this.provider,
      {
        prompt: new URL('./inbox-triage.md', import.meta.url),
        vars: {
          species: input.pet?.species ?? 'unknown',
          age: input.pet?.ageYears == null ? 'unknown' : `${input.pet.ageYears} years`,
        },
        message: JSON.stringify({ pet: input.pet, records: input.records, conversation: input.messages }),
        maxTokens: INBOX_TRIAGE_MAX_TOKENS,
        timeoutMs: this.timeoutMs,
      },
      { schema: InboxTriageOutput, what: 'a conversation triage' },
    );
    const reason = raw.reason.replace(/\s+/g, ' ').trim();
    return {
      urgency: raw.urgency,
      reason: reason.length > TRIAGE_REASON_CHARS ? `${reason.slice(0, TRIAGE_REASON_CHARS - 1)}…` : reason,
      suggestedAction: raw.suggestedAction,
    };
  }
}
