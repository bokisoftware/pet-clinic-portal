import { Type } from '@sinclair/typebox';
import { completeJson } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';

export const QUICK_REPLIES_MAX = 3;
export const QUICK_REPLY_CHARS = 80;

export const QuickRepliesOutput = Type.Object({ suggestions: Type.Array(Type.String()) });

export type QuickRepliesInput = {
  viewer: 'owner' | 'vet';
  pet: { name: string; species: string; ageYears: number | null } | null;
  records: { kind: string; occurredAt: string; data: unknown }[];
  messages: { from: 'owner' | 'clinic'; at: string; body: string }[];
};

const VIEWER = {
  owner: 'the pet owner',
  vet: 'the vet',
};

const RULES = {
  owner:
    'The owner is not a clinician: suggest simple follow-ups such as a thank-you, a clarifying question, an offer to send a photo or to book an appointment.',
  vet: 'The vet speaks for the clinic: keep the tone professional and use only facts that appear in the conversation or the records. Never invent results, doses, diagnoses or appointment times; when an examination is needed, suggest booking a visit, and when it sounds urgent, suggest calling the clinic.',
};

export const QUICK_REPLIES_TIMEOUT_MS = 15_000;
const QUICK_REPLIES_MAX_TOKENS = 300;

export class QuickRepliesAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = QUICK_REPLIES_TIMEOUT_MS,
  ) {}

  async run(input: QuickRepliesInput): Promise<string[]> {
    const raw = await completeJson(
      this.provider,
      {
        prompt: new URL('./quick-replies.md', import.meta.url),
        vars: { viewer: VIEWER[input.viewer], rules: RULES[input.viewer] },
        message: JSON.stringify({
          replyingAs: input.viewer,
          pet: input.pet,
          records: input.records,
          conversation: input.messages,
        }),
        maxTokens: QUICK_REPLIES_MAX_TOKENS,
        timeoutMs: this.timeoutMs,
      },
      { schema: QuickRepliesOutput, what: 'quick replies', subject: 'Quick replies' },
    );
    const seen = new Set<string>();
    const suggestions: string[] = [];
    for (const item of raw.suggestions) {
      const text = item.replace(/\s+/g, ' ').trim();
      if (!text || text.length > QUICK_REPLY_CHARS || seen.has(text.toLowerCase())) continue;
      seen.add(text.toLowerCase());
      suggestions.push(text);
      if (suggestions.length === QUICK_REPLIES_MAX) break;
    }
    return suggestions;
  }
}
