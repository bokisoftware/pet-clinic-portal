import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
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

  async draft(context: ReplyContext): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./reply-draft.md', import.meta.url)), {
      vetName: context.vetName,
      clinicName: context.clinicName,
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            pet: context.pet,
            records: context.records,
            conversation: context.messages,
          }),
        },
      ],
      maxTokens: REPLY_MAX_TOKENS,
      timeoutMs: REPLY_TIMEOUT_MS,
    });
    const text = toPlainText(completion.text);
    if (!text) throw new UpstreamError('The model returned an empty reply');
    return text;
  }
}
