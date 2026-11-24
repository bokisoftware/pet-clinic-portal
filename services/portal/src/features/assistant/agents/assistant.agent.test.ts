import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../../common/http/errors.js';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { AssistantAgent } from './assistant.agent.js';

const base = {
  petName: 'Max',
  species: 'dog',
  clinicName: 'North Paws',
  today: '2026-10-30',
  history: [],
  chunks: [],
  records: [],
  invoices: [],
};

describe('AssistantAgent', () => {
  it("gives the model the pet's invoices with plain dates and never lets it cite them", async () => {
    const provider = new RecordingProvider();
    await new AssistantAgent(provider).run({
      ...base,
      question: 'Did I pay for the last visit?',
      invoices: [
        {
          number: 'NP-2026-000010',
          status: 'issued',
          total: '€60.00',
          issuedAt: '2026-10-20T08:00:00Z',
          paidAt: null,
        },
      ],
    });
    const context = JSON.parse(provider.requests[0]!.messages[0]!.content) as { invoices: unknown[] };
    expect(context.invoices).toEqual([
      { number: 'NP-2026-000010', total: '€60.00', status: 'issued', issued: '10 days ago', paid: null },
    ]);
    expect(provider.requests[0]!.system).toContain('an issued invoice is unpaid');
  });

  it('sends the clinic, pet, date and JSON context, and keeps citations it was given', async () => {
    const provider = new RecordingProvider();
    const result = await new AssistantAgent(provider).run({
      ...base,
      question: 'Can I book a check?',
      chunks: [{ articleId: 'a1', chunkIndex: 0, title: 'Ears', content: 'c', distance: 0.1 }],
    });
    const request = provider.requests[0]!;
    expect(request.system).toMatch(/^# agent: assistant/);
    expect(request.system).toContain('North Paws');
    expect(request.system).toContain('Max, a dog');
    expect(request.system).toContain('2026-10-30');
    expect(JSON.parse(request.messages[0]!.content)).toMatchObject({
      question: 'Can I book a check?',
      chunks: [{ articleId: 'a1' }],
    });
    expect(result).toEqual({
      answer:
        "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.",
      citations: [{ articleId: 'a1' }],
      suggestBooking: true,
      urgency: 'routine',
    });
  });

  it('replays the last turns as a conversation before the new question', async () => {
    const provider = new RecordingProvider();
    const history = Array.from({ length: 6 }, (_, turn) => ({ question: `q${turn}`, answer: `a${turn}` }));
    await new AssistantAgent(provider).run({ ...base, question: 'and the dose?', history });
    const roles = provider.requests[0]!.messages.map((message) => message.role);
    expect(roles).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
    ]);
    expect(provider.requests[0]!.messages[0]!.content).toBe('q2');
  });

  it('drops citations to sources it was not given', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({
      text: JSON.stringify({ answer: 'Yes.', citations: [{ articleId: 'made-up' }], suggestBooking: false }),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    const result = await new AssistantAgent(provider).run({ ...base, question: 'q' });
    expect(result.citations).toEqual([]);
  });

  it('rejects an answer that does not match the schema', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({ text: '{"nope":true}', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new AssistantAgent(provider).run({ ...base, question: 'q' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });
});
