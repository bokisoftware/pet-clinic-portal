import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';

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
    'The owner is not a clinician: suggest simple follow-ups such as a thank-you, a clarifying question, an offer to send a photo or to book a visit.',
  vet: 'The vet speaks for the clinic: keep the tone professional and use only facts that appear in the conversation or the records. Never invent results, doses, diagnoses or appointment times; when an examination is needed, suggest booking a visit, and when it sounds urgent, suggest calling the clinic.',
};

export const QUICK_REPLIES_TIMEOUT_MS = 15_000;

export class QuickRepliesAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = QUICK_REPLIES_TIMEOUT_MS,
  ) {}

  async run(input: QuickRepliesInput): Promise<string[]> {
    const system = interpolate(loadPrompt(new URL('./quick-replies.md', import.meta.url)), {
      viewer: VIEWER[input.viewer],
      rules: RULES[input.viewer],
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            replyingAs: input.viewer,
            pet: input.pet,
            records: input.records,
            conversation: input.messages,
          }),
        },
      ],
      json: QuickRepliesOutput,
      maxTokens: 300,
      timeoutMs: this.timeoutMs,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(QuickRepliesOutput, raw))
      throw new Error('quick replies did not match the expected shape');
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
