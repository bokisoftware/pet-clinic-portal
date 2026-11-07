import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import { RecordsAgent } from './records.agent.js';

const pet = { name: 'Max', species: 'dog' };
const today = '2026-10-30';

function scripted(json: unknown): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async () => ({
    text: JSON.stringify(json),
    json,
    usage: { inputTokens: 1, outputTokens: 1 },
  });
  return provider;
}

describe('RecordsAgent', () => {
  it('refine: tells the model the pet, the age and the format, and strips Markdown from the answer', async () => {
    const provider = new RecordingProvider();
    provider.complete = async (request) => {
      provider.requests.push(request);
      return { text: '**S:** Bright\n- O: NSF', usage: { inputTokens: 1, outputTokens: 1 } };
    };
    const refined = await new RecordsAgent(provider).refine('bar nsf', { ...pet, ageYears: 7 }, 'soap');
    expect(refined).toBe('S: Bright\nO: NSF');
    expect(provider.requests[0]!.system).toContain('Max, a dog, 7 years old');
    expect(provider.requests[0]!.system).toContain('SOAP form');
    const prose = new RecordingProvider();
    await new RecordsAgent(prose).refine('bar', { ...pet, ageYears: null }, 'prose');
    expect(prose.requests[0]!.system).toContain(
      'Max, a dog. Rewrite them as a clean clinical note in short paragraphs',
    );
  });

  it('refine: an empty answer is an upstream error', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => ({ text: '  ', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(
      new RecordsAgent(provider).refine('bar', { ...pet, ageYears: 1 }, 'prose'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('structure: sends today and the raw notes, and returns a draft', async () => {
    const provider = new RecordingProvider();
    const draft = await new RecordsAgent(provider).structure(
      'Mild otitis externa, left ear\nDrops twice daily for a week',
      pet,
      today,
    );
    expect(provider.requests[0]!.system).toContain(today);
    expect(draft.diagnosis).toBe('Mild otitis externa, left ear');
    expect(draft.medications[0]?.durationDays).toBe(7);
    expect('followUpAt' in draft).toBe(false);
  });

  it('structure: keeps an as-needed medication without a duration and drops nameless ones', async () => {
    const draft = await new RecordsAgent(
      scripted({
        diagnosis: 'Arthritis',
        medications: [
          { name: 'Meloxicam', dosage: '0.1 mg/kg', durationDays: null },
          { name: '', dosage: 'x', durationDays: 3 },
        ],
        followUpAt: '2026-11-09',
      }),
    ).structure('notes', pet, today);
    expect(draft).toEqual({
      diagnosis: 'Arthritis',
      medications: [{ name: 'Meloxicam', dosage: '0.1 mg/kg' }],
      followUpAt: '2026-11-09',
    });
  });

  it('structure: drops a follow-up date in the past or not a date', async () => {
    const past = await new RecordsAgent(
      scripted({ diagnosis: 'x', medications: [], followUpAt: '2025-01-01' }),
    ).structure('n', pet, today);
    const garbage = await new RecordsAgent(
      scripted({ diagnosis: 'x', medications: [], followUpAt: 'next week' }),
    ).structure('n', pet, today);
    expect('followUpAt' in past).toBe(false);
    expect('followUpAt' in garbage).toBe(false);
  });

  it('structure: no diagnosis or the wrong shape is an UpstreamError', async () => {
    await expect(
      new RecordsAgent(scripted({ diagnosis: ' ', medications: [] })).structure('x', pet, today),
    ).rejects.toBeInstanceOf(UpstreamError);
    await expect(
      new RecordsAgent(scripted({ diagnosis: 'x' })).structure('x', pet, today),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('summarize: returns the owner-facing paragraph; empty output is an UpstreamError', async () => {
    const text = await new RecordsAgent(new RecordingProvider()).summarize(
      { diagnosis: 'Mild otitis externa', medications: [] },
      pet,
    );
    expect(text).toContain('Max was seen today');
    const empty = new RecordingProvider();
    empty.complete = async () => ({ text: '   ', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(
      new RecordsAgent(empty).summarize({ diagnosis: 'x', medications: [] }, pet),
    ).rejects.toBeInstanceOf(UpstreamError);
  });
});
