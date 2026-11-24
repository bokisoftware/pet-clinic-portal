import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { InboxTriageAgent, type InboxTriageInput } from './inbox-triage.agent.js';

const input: InboxTriageInput = {
  pet: { name: 'Max', species: 'dog', ageYears: 7 },
  records: [{ kind: 'medication', occurredAt: '2026-10-01', data: { name: 'Otic drops' } }],
  messages: [
    { from: 'owner', at: '2026-10-02T10:00:00Z', body: 'Still scratching' },
    { from: 'clinic', at: '2026-10-02T11:00:00Z', body: 'Keep the drops going' },
    { from: 'owner', at: '2026-10-03T10:00:00Z', body: 'He is vomiting now' },
  ],
};

describe('InboxTriageAgent', () => {
  it('reads urgency, reason and action from the last owner message with the fake provider', async () => {
    const provider = new RecordingProvider();
    const result = await new InboxTriageAgent(provider).run(input);
    expect(result).toEqual({ urgency: 'soon', reason: expect.any(String), suggestedAction: 'book' });
    expect(provider.requests[0]?.system).toContain('Species: dog. Age: 7 years.');
    const sent = JSON.parse(provider.requests[0]!.messages[0]!.content) as { conversation: unknown[] };
    expect(sent.conversation).toHaveLength(3);
    expect(
      await new InboxTriageAgent(new RecordingProvider()).run({
        ...input,
        pet: null,
        messages: [{ from: 'owner', at: '2026-10-03T10:00:00Z', body: 'He cannot breathe properly' }],
      }),
    ).toMatchObject({ urgency: 'urgent', suggestedAction: 'call' });
  });

  it('clips a long reason to 120 characters and rejects an unexpected shape', async () => {
    const long = new RecordingProvider();
    long.complete = async () => ({
      text: JSON.stringify({ urgency: 'routine', reason: 'x'.repeat(200), suggestedAction: 'reply' }),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    const result = await new InboxTriageAgent(long).run(input);
    expect(result.reason).toHaveLength(120);
    expect(result.reason.endsWith('…')).toBe(true);
    const odd = new RecordingProvider();
    odd.complete = async () => ({
      text: JSON.stringify({ urgency: 'maybe', reason: 'x', suggestedAction: 'reply' }),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    await expect(new InboxTriageAgent(odd).run(input)).rejects.toThrow('could not be written');
  });
});
