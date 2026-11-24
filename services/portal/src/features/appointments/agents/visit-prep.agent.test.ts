import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { UpstreamError } from '../../../common/http/errors.js';
import { MAX_PREP_LINES, prepLines, VisitPrepAgent, type VisitPrepInput } from './visit-prep.agent.js';

const input: VisitPrepInput = {
  petName: 'Miso',
  species: 'cat',
  ageYears: 3,
  reason: 'Blood test and FVRCP booster',
  today: '2026-11-02',
  firstVisit: false,
  records: [
    { kind: 'vaccination', occurredAt: '2025-10-01', data: { vaccine: 'FVRCP', nextDueAt: '2026-10-01' } },
  ],
};

function scripted(json: unknown): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async () => ({
    text: JSON.stringify(json),
    json,
    usage: { inputTokens: 1, outputTokens: 1 },
  });
  return provider;
}

describe('VisitPrepAgent', () => {
  it('tells the model the pet, the reason and computed due dates, and returns the scripted lines', async () => {
    const provider = new RecordingProvider();
    const lines = await new VisitPrepAgent(provider).run(input);
    const request = provider.requests[0]!;
    expect(request.system).toContain('Miso, a 3-year-old cat');
    expect(request.system).toContain('"Blood test and FVRCP booster"');
    expect(request.messages[0]!.content).toContain('"due":"overdue by 32 days"');
    expect(lines[0]).toBe('No food from midnight before the appointment; water is fine.');
    expect(lines).toContain('Bring the vaccination record if you have it at home.');
    expect(lines.some((line) => /carrier/.test(line))).toBe(true);
    expect(lines.length).toBeLessThanOrEqual(MAX_PREP_LINES);
  });

  it('strips bullets, drops blanks and repeats, capitalises and keeps at most five lines', () => {
    expect(
      prepLines({
        lines: ['- bring a carrier', '', 'Bring a carrier', '* water is fine', 'c', 'd', 'e', 'f'],
      }),
    ).toEqual(['Bring a carrier', 'Water is fine', 'C', 'D', 'E']);
  });

  it('rejects an unexpected shape and an empty list as upstream failures', async () => {
    await expect(new VisitPrepAgent(scripted({ text: 'x' })).run(input)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    await expect(new VisitPrepAgent(scripted({ lines: [' '] })).run(input)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });
});
