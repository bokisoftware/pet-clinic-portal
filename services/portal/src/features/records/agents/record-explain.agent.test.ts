import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../../common/http/errors.js';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { RecordExplainAgent } from './record-explain.agent.js';

const pet = { name: 'Max', species: 'dog', ageYears: 7 };
const lab = {
  kind: 'lab',
  occurredAt: '2026-06-01T09:00:00.000Z',
  data: { test: 'ALT', result: '140', unit: 'U/L', referenceRange: '10-100', flag: 'high' },
};

describe('RecordExplainAgent', () => {
  it('names the pet in the prompt, sends the record and returns the explanation text', async () => {
    const provider = new RecordingProvider();
    const { text, fallback } = await new RecordExplainAgent(provider).explain(lab, pet);
    expect(fallback).toBe(false);
    expect(text).toContain('ALT');
    expect(text).not.toContain('ask your vet');
    const request = provider.requests[0]!;
    expect(request.system).toContain('Max, a dog, 7 years old');
    expect(request.json).toBeDefined();
    const sent = JSON.parse(request.messages[0]!.content) as { record: { kind: string } };
    expect(sent.record.kind).toBe('lab');
  });

  it('leaves the age out when it is unknown and accepts the answer from text', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({
      text: '{"text":"# Plain\\n\\nThe test looks at the liver."}',
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    const { text } = await new RecordExplainAgent(provider).explain(lab, { ...pet, ageYears: null });
    expect(text).toBe('Plain\n\nThe test looks at the liver.');
  });

  it('rejects an unexpected shape and an empty text', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({ text: '{"answer":"x"}', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new RecordExplainAgent(provider).explain(lab, pet)).rejects.toBeInstanceOf(UpstreamError);
    provider.complete = async () => ({
      text: '',
      json: { text: '  ' },
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    await expect(new RecordExplainAgent(provider).explain(lab, pet)).rejects.toBeInstanceOf(UpstreamError);
  });
});
