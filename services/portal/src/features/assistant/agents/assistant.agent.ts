import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import type { InvoiceFact } from '../../../common/clients/billing-client.js';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { Message, ModelProvider } from '../../../common/ai/provider.js';
import { describeAgo, withDateFacts } from '../../../common/ai/record-facts.js';
import type { KnowledgeHit, RecordContext } from '../../../common/ai/retrieval.js';
import { parseJson } from '../../../common/ai/json.js';
import { URGENCIES } from '../../../common/vocabulary.js';
import { EnumOf } from '../../../common/schema.js';

export const AssistantOutput = Type.Object({
  answer: Type.String({ minLength: 1 }),
  citations: Type.Array(
    Type.Object({ recordId: Type.Optional(Type.String()), articleId: Type.Optional(Type.String()) }),
  ),
  suggestBooking: Type.Boolean(),
  urgency: Type.Optional(EnumOf(URGENCIES)),
});

export type ConversationTurn = { question: string; answer: string };

export type AssistantInput = {
  question: string;
  history: ConversationTurn[];
  petName: string;
  species: string;
  clinicName: string;
  today: string;
  chunks: KnowledgeHit[];
  records: RecordContext[];
  invoices: InvoiceFact[];
};

export type AssistantAnswer = {
  answer: string;
  citations: { recordId?: string; articleId?: string }[];
  suggestBooking: boolean;
  urgency?: 'routine' | 'soon' | 'urgent';
};

export const MAX_HISTORY_TURNS = 4;

export class AssistantAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: AssistantInput): Promise<AssistantAnswer> {
    const system = interpolate(loadPrompt(new URL('./assistant.md', import.meta.url)), {
      clinicName: input.clinicName,
      petName: input.petName,
      species: input.species,
      today: input.today,
    });
    const history: Message[] = input.history.slice(-MAX_HISTORY_TURNS).flatMap((turn): Message[] => [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer },
    ]);
    const context = {
      question: input.question,
      chunks: input.chunks.map((chunk) => ({
        articleId: chunk.articleId,
        title: chunk.title,
        content: chunk.content,
      })),
      records: input.records.map((record) =>
        withDateFacts(
          {
            id: record.id,
            kind: record.kind,
            occurredAt: record.occurredAt,
            data: record.data,
            summary: record.summary,
          },
          input.today,
        ),
      ),
      invoices: input.invoices.map((invoice) => ({
        number: invoice.number,
        total: invoice.total,
        status: invoice.status,
        issued: invoice.issuedAt ? describeAgo(invoice.issuedAt.slice(0, 10), input.today) : null,
        paid: invoice.paidAt ? describeAgo(invoice.paidAt.slice(0, 10), input.today) : null,
      })),
    };
    const completion = await this.provider.complete({
      system,
      messages: [...history, { role: 'user', content: JSON.stringify(context) }],
      json: AssistantOutput,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(AssistantOutput, raw))
      throw new UpstreamError('The assistant returned an unexpected answer shape');
    const knownIds = new Set([
      ...input.chunks.map((chunk) => chunk.articleId),
      ...input.records.map((record) => record.id),
    ]);
    const answer: AssistantAnswer = {
      answer: toPlainText(raw.answer),
      citations: raw.citations.filter(
        (citation) =>
          (citation.articleId ?? citation.recordId) !== undefined &&
          knownIds.has(citation.articleId ?? citation.recordId ?? ''),
      ),
      suggestBooking: raw.suggestBooking,
    };
    if (raw.urgency) answer.urgency = raw.urgency;
    return answer;
  }
}
