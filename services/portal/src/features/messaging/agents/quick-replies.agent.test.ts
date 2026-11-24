import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { QuickRepliesAgent, type QuickRepliesInput } from './quick-replies.agent.js';

const input: QuickRepliesInput = {
  viewer: 'vet',
  pet: { name: 'Max', species: 'dog', ageYears: 7 },
  records: [],
  messages: [{ from: 'owner', at: '2026-10-02T10:00:00Z', body: 'Still scratching' }],
};

describe('QuickRepliesAgent', () => {
  it('tells the model who is replying and returns the fake suggestions for each side', async () => {
    const provider = new RecordingProvider();
    const vet = await new QuickRepliesAgent(provider).run(input);
    expect(vet).toHaveLength(3);
    expect(provider.requests[0]?.system).toContain('the vet can send next');
    expect(provider.requests[0]?.system).toContain('Never invent results');
    const owner = await new QuickRepliesAgent(provider).run({ ...input, viewer: 'owner' });
    expect(owner).not.toEqual(vet);
    expect(provider.requests[1]?.system).toContain('the pet owner can send next');
    for (const text of [...vet, ...owner]) expect(text.length).toBeLessThanOrEqual(80);
  });

  it('keeps at most three distinct suggestions of 80 characters and rejects an unexpected shape', async () => {
    const noisy = new RecordingProvider();
    noisy.complete = async () => ({
      text: JSON.stringify({
        suggestions: ['  One ', 'one', 'x'.repeat(81), '', 'Two', 'Three', 'Four'],
      }),
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    expect(await new QuickRepliesAgent(noisy).run(input)).toEqual(['One', 'Two', 'Three']);
    const odd = new RecordingProvider();
    odd.complete = async () => ({ text: '{"suggestions":"no"}', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new QuickRepliesAgent(odd).run(input)).rejects.toThrow('could not be written');
  });
});
