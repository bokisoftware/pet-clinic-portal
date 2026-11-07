import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import {
  keepSynopsisLine,
  MAX_SYNOPSIS_LINES,
  readable,
  SynopsisAgent,
  type SynopsisInput,
} from './synopsis.agent.js';

const input: SynopsisInput = {
  petName: 'Max',
  species: 'dog',
  breed: 'Labrador Retriever',
  ageYears: 7,
  today: '2026-10-30',
  records: [
    {
      kind: 'vaccination',
      occurredAt: '2025-11-04',
      data: { vaccine: 'Rabies', nextDueAt: '2026-11-04' },
      summary: null,
    },
  ],
};

function scripted(text: string): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async (request) => {
    provider.requests.push(request);
    return { text, usage: { inputTokens: 1, outputTokens: 1 } };
  };
  return provider;
}

describe('SynopsisAgent', () => {
  it('describes the pet and hands the model computed due dates', async () => {
    const provider = scripted('Rabies due in 5 days');
    await new SynopsisAgent(provider).run(input);
    const request = provider.requests[0]!;
    expect(request.system).toContain('a 7-year-old Labrador Retriever dog');
    expect(request.messages[0]!.content).toContain('"due":"due in 5 days"');
  });

  it('strips bullets, drops blank lines and keeps at most four lines', async () => {
    const lines = await new SynopsisAgent(scripted('- one\n\n* two\n• three\nfour\nfive')).run(input);
    expect(lines).toEqual(['One', 'Two', 'Three', 'Four']);
    expect(lines.length).toBeLessThanOrEqual(MAX_SYNOPSIS_LINES);
  });

  it('treats an empty answer as an upstream failure', async () => {
    await expect(new SynopsisAgent(scripted('  \n ')).run(input)).rejects.toBeInstanceOf(UpstreamError);
  });
});

describe('synopsis wording', () => {
  it('sends records to the model in plain words, not field names', () => {
    expect(
      readable({
        diagnosis: 'Otitis',
        followUpAt: '2026-11-02',
        medications: [{ name: 'Drops', durationDays: 7 }],
      }),
    ).toEqual({
      diagnosis: 'Otitis',
      'follow-up': '2026-11-02',
      medicines: [{ medicine: 'Drops', days: 7 }],
    });
  });

  it('drops lines that only say something is absent or that start with a field name', () => {
    expect(keepSynopsisLine('Medication: none')).toBe(false);
    expect(keepSynopsisLine('No vaccinations recorded')).toBe(false);
    expect(keepSynopsisLine('followUpAt: 20 Sep')).toBe(false);
    expect(keepSynopsisLine('Weight 32.5 kg, up 0.7 kg since 1 Oct')).toBe(true);
    expect(keepSynopsisLine('Rabies due in 4 days')).toBe(true);
  });
});
