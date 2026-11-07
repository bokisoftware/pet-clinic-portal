import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import {
  HOME_CARE_MAX_CHARS,
  HomeCareAgent,
  homeCareText,
  medicineLines,
  recordedMedicines,
  type HomeCareInput,
} from './home-care.agent.js';

const input: HomeCareInput = {
  petName: 'Max',
  species: 'dog',
  ageYears: 7,
  visitDate: '2 November 2026',
  reason: 'Ear scratching',
  today: '2026-11-02',
  records: [
    {
      kind: 'visit',
      occurredAt: '2026-11-02',
      data: {
        diagnosis: 'Otitis externa, left ear',
        medications: [{ name: 'Surolan', dosage: '3 drops twice daily', durationDays: 7 }],
        followUpAt: '2026-11-12',
      },
      summary: null,
    },
    {
      kind: 'medication',
      occurredAt: '2026-11-02',
      data: { name: 'Meloxicam', dosage: '1 ml daily' },
      summary: null,
    },
  ],
};

function scripted(json: unknown): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async (request) => {
    provider.requests.push(request);
    return { text: JSON.stringify(json), json, usage: { inputTokens: 1, outputTokens: 1 } };
  };
  return provider;
}

describe('HomeCareAgent', () => {
  it('describes the pet and the visit, and hands the model readable records with their dates', async () => {
    const provider = new RecordingProvider();
    const text = await new HomeCareAgent(provider).draft(input);
    const request = provider.requests[0]!;
    expect(request.system).toContain('Max, a 7-year-old dog');
    expect(request.system).toContain('2 November 2026');
    expect(request.system).toContain('"Ear scratching"');
    expect(request.messages[0]!.content).toContain('"when":"today"');
    expect(request.messages[0]!.content).toContain('"medicines":[{"medicine":"Surolan"');
    expect(text.startsWith('Home care after the visit on 2 November 2026:')).toBe(true);
    expect(text).toContain('otitis externa, left ear');
    expect(text).toContain('Surolan: 3 drops twice daily');
    expect(text).toContain('Meloxicam: 1 ml daily');
    expect(text).toContain('When to come back');
  });

  it('keeps only medicine lines that name a recorded medicine and adds the recorded ones the model skipped', () => {
    const recorded = recordedMedicines(input.records);
    expect(recorded.map((m) => m.name)).toEqual(['Surolan', 'Meloxicam']);
    expect(
      medicineLines(
        [
          '- **Surolan**: 3 drops in the left ear twice a day for 7 days.',
          'Amoxicillin: 250 mg twice daily.',
        ],
        recorded,
      ),
    ).toEqual(['Surolan: 3 drops in the left ear twice a day for 7 days.', 'Meloxicam: 1 ml daily.']);
  });

  it('says so when the records name no medicine, whatever the model wrote', () => {
    const text = homeCareText(
      { found: 'Healthy', medicines: ['Ibuprofen 200 mg'], watchFor: [], comeBack: 'Next year.' },
      { ...input, records: [] },
    );
    expect(text).toContain('No medicines were prescribed at this visit.');
    expect(text).not.toContain('Ibuprofen');
    expect(text).not.toContain('What to watch for');
  });

  it('stays inside the length of a note record', () => {
    const text = homeCareText(
      {
        found: 'x'.repeat(400),
        medicines: [],
        watchFor: Array(6).fill('y'.repeat(240)),
        comeBack: 'z'.repeat(300),
      },
      { ...input, records: [] },
    );
    expect(text.length).toBeLessThanOrEqual(HOME_CARE_MAX_CHARS);
  });

  it('rejects an unexpected shape and empty findings as upstream failures', async () => {
    await expect(new HomeCareAgent(scripted({ found: 'x' })).draft(input)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    await expect(
      new HomeCareAgent(scripted({ found: ' ', medicines: [], watchFor: [], comeBack: 'Soon' })).draft(input),
    ).rejects.toBeInstanceOf(UpstreamError);
  });
});
