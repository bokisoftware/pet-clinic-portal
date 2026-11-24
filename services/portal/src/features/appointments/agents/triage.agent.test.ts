import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { TriageAgent } from './triage.agent.js';

describe('TriageAgent', () => {
  it('classifies urgent for bleeding or breathing trouble and routine otherwise, 30 minutes', async () => {
    const agent = new TriageAgent(new RecordingProvider());
    expect(
      await agent.run({ reason: 'Coughing and short of breath', species: 'dog', ageYears: 7 }),
    ).toMatchObject({ urgency: 'urgent' });
    expect(await agent.run({ reason: 'Annual check-up', species: 'cat', ageYears: null })).toMatchObject({
      urgency: 'routine',
    });
  });

  it('rejects with the reason on a timeout, a provider error, or an unexpected shape', async () => {
    const input = { reason: 'x', species: 'dog', ageYears: 1 };
    const slow = new RecordingProvider();
    slow.complete = () => new Promise(() => undefined);
    await expect(new TriageAgent(slow, 20).run(input)).rejects.toThrow('triage gave up after 20ms');
    const failing = new RecordingProvider();
    failing.complete = async () => {
      throw new Error('boom');
    };
    await expect(new TriageAgent(failing).run(input)).rejects.toThrow('boom');
    const odd = new RecordingProvider();
    odd.complete = async () => ({ text: '{"urgency":"maybe"}', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new TriageAgent(odd).run(input)).rejects.toThrow('could not be written');
  });

  it('tells the model the species and age', async () => {
    const provider = new RecordingProvider();
    await new TriageAgent(provider).run({ reason: 'Limping', species: 'rabbit', ageYears: 3 });
    expect(provider.requests[0]?.system).toContain('Species: rabbit. Age: 3 years.');
  });
});
