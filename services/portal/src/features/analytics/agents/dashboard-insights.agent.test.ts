import { describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import type { Completion } from '../../../common/ai/provider.js';
import {
  cleanFollowUps,
  DashboardInsightsAgent,
  groundedFindings,
  numbersIn,
  onlyKnownNumbers,
  type FigureFacts,
} from './dashboard-insights.agent.js';

const figures: FigureFacts[] = [
  {
    id: 'appointments',
    label: 'Appointments',
    facts: '1,021 in the last 90 days; 1,082 in the 90 days before (-6%).',
  },
  {
    id: 'no_show_rate',
    label: 'No-show rate',
    facts: '11.7% in the last 90 days; 10.1% in the 90 days before (+1.6 points).',
  },
  { id: 'busiest_times', label: 'Busiest weekdays and hours', facts: 'Busiest hour: 10:00 with 508 visits.' },
];

function replying(json: unknown): RecordingProvider {
  const provider = new RecordingProvider();
  provider.complete = async (): Promise<Completion> => ({
    text: JSON.stringify(json),
    usage: { inputTokens: 1, outputTokens: 1 },
  });
  return provider;
}

const request = { scope: 'North Paws', periodLabel: '90 days', figures };

describe('DashboardInsightsAgent', () => {
  it('reads numbers with thousands separators, decimals and signs as plain values', () => {
    expect([...numbersIn('Fell to 1,021 from 1,082 (-6%), 11.70% and 10:00')]).toEqual([
      '1021',
      '1082',
      '6',
      '11.7',
      '10',
      '0',
    ]);
    expect(onlyKnownNumbers('No numbers here', new Set())).toBe(true);
    expect(onlyKnownNumbers('Rose to 12%', new Set(['11.7']))).toBe(false);
  });

  it('keeps findings whose figure exists and whose numbers come from that figure', () => {
    const findings = groundedFindings(
      {
        findings: [
          {
            headline: '**No-shows rose**',
            text: 'The rate rose to 11.7% from 10.1%.',
            figure: 'no_show_rate',
            tone: 'bad',
          },
          { headline: 'Revenue up', text: 'Revenue rose.', figure: 'revenue', tone: 'good' },
          {
            headline: 'Invented',
            text: 'No-shows will reach 15% next month.',
            figure: 'no_show_rate',
            tone: 'bad',
          },
          {
            headline: 'Borrowed',
            text: 'Appointments fell to 1,021 at 10:00.',
            figure: 'no_show_rate',
            tone: 'watch',
          },
          {
            headline: 'Fewer visits',
            text: 'Down 6% over the last 90 days to 1,021.',
            figure: 'appointments',
            tone: 'watch',
          },
          { headline: 'No-shows rose', text: 'Duplicate headline.', figure: 'no_show_rate', tone: 'bad' },
          { headline: ' ', text: 'Empty headline.', figure: 'appointments', tone: 'good' },
          { headline: 'x'.repeat(91), text: 'Too long.', figure: 'appointments', tone: 'good' },
        ],
      },
      figures,
      '90 days',
    );
    expect(findings).toEqual([
      {
        headline: 'No-shows rose',
        text: 'The rate rose to 11.7% from 10.1%.',
        figure: 'no_show_rate',
        tone: 'bad',
      },
      {
        headline: 'Fewer visits',
        text: 'Down 6% over the last 90 days to 1,021.',
        figure: 'appointments',
        tone: 'watch',
      },
    ]);
  });

  it('keeps at most six findings and two plain, distinct follow-up questions', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      headline: `Point ${'abcdefgh'[i] ?? ''}`,
      text: 'Busiest at 10:00.',
      figure: 'busiest_times',
      tone: 'watch' as const,
    }));
    expect(groundedFindings({ findings: many }, figures, '90 days')).toHaveLength(6);
    expect(cleanFollowUps(['**Which vet?**', 'Which vet?', 'Next?', 'Third?'])).toEqual([
      'Which vet?',
      'Next?',
    ]);
    expect(cleanFollowUps([' ', 'x'.repeat(201)])).toEqual([]);
    expect(cleanFollowUps(undefined)).toEqual([]);
  });

  it('sends the figures, not rows, and returns the grounded analysis from the fake model', async () => {
    const provider = new RecordingProvider();
    const draft = await new DashboardInsightsAgent(provider).analyse(request);
    expect(draft.findings.map((f) => f.figure)).toEqual(['appointments', 'no_show_rate', 'busiest_times']);
    expect(draft.followUps).toEqual(['Which vet saw the most appointments in the last 90 days?']);
    const sent = provider.requests[0];
    expect(sent?.system).toContain('# agent: dashboard-insights');
    expect(sent?.system).toContain('North Paws');
    expect(JSON.parse(sent?.messages[0]?.content ?? '{}')).toEqual({
      scope: 'North Paws',
      period: '90 days',
      figures,
    });
  });

  it('rejects an unexpected shape and an analysis with nothing grounded', async () => {
    await expect(new DashboardInsightsAgent(replying({ points: [] })).analyse(request)).rejects.toMatchObject(
      {
        message: 'The analysis could not be written. Try again.',
        context: { reason: 'analysis does not match the schema' },
      },
    );
    await expect(
      new DashboardInsightsAgent(
        replying({
          findings: [{ headline: 'Made up', text: 'Up 40%.', figure: 'appointments', tone: 'good' }],
        }),
      ).analyse(request),
    ).rejects.toMatchObject({ context: { reason: 'analysis without grounded findings' } });
    const provider = new RecordingProvider();
    provider.complete = async () => ({ text: 'not json', usage: { inputTokens: 1, outputTokens: 1 } });
    await expect(new DashboardInsightsAgent(provider).analyse(request)).rejects.toMatchObject({
      context: { reason: 'analysis does not match the schema' },
    });
  });
});
