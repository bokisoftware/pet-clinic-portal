import { completeText } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export type ReplyContext = {
  clinicName: string;
  vetName: string;
  pet: { name: string; species: string; ageYears: number | null } | null;
  records: { kind: string; occurredAt: string; data: unknown }[];
  messages: { from: 'owner' | 'clinic'; author: string; at: string; body: string }[];
};

export const REPLY_MAX_TOKENS = 700;
export const REPLY_TIMEOUT_MS = 30_000;

export class ReplyAgent {
  constructor(private readonly provider: ModelProvider) {}

  draft(context: ReplyContext): Promise<string> {
    return completeText(
      this.provider,
      {
        prompt: new URL('./reply-draft.md', import.meta.url),
        vars: { vetName: context.vetName, clinicName: context.clinicName },
        message: JSON.stringify({
          pet: context.pet,
          records: context.records,
          conversation: context.messages,
        }),
        maxTokens: REPLY_MAX_TOKENS,
        timeoutMs: REPLY_TIMEOUT_MS,
      },
      'reply',
    );
  }
}
