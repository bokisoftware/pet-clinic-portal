import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../../common/http/errors.js';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { ReplyAgent, type ReplyContext } from './reply.agent.js';

const context: ReplyContext = {
  clinicName: 'North Paws',
  vetName: 'Dr. Ann James',
  pet: { name: 'Max', species: 'dog', ageYears: 7 },
  records: [
    { kind: 'medication', occurredAt: '2026-10-01', data: { name: 'Otic drops', dosage: '5 drops' } },
  ],
  messages: [{ from: 'owner', author: 'Mia', at: '2026-10-02T10:00:00Z', body: 'Still scratching' }],
};

describe('ReplyAgent', () => {
  it('names the vet and clinic and sends the thread and records to the model', async () => {
    const provider = new RecordingProvider();
    const draft = await new ReplyAgent(provider).draft(context);
    expect(draft).toBe("Thanks for your message. I'll look into it and reply today.");
    expect(provider.requests[0]!.system).toContain('Dr. Ann James, a vet at North Paws');
    const sent = JSON.parse(provider.requests[0]!.messages[0]!.content) as { records: unknown[] };
    expect(sent.records).toHaveLength(1);
  });

  it('rejects an empty draft', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({ text: '', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new ReplyAgent(provider).draft({ ...context, pet: null })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });
});
