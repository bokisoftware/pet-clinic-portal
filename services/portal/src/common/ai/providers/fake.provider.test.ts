import { describe, expect, it } from 'vitest';
import { EMBEDDING_DIMENSIONS } from '../provider.js';
import { fakeEmbedding, FakeProvider } from './fake.provider.js';

function cosine(a: number[], b: number[]): number {
  return a.reduce((acc, x, i) => acc + x * (b[i] ?? 0), 0);
}

describe('FakeProvider', () => {
  it('embeds deterministically into the configured number of normalised dimensions, and related texts land closer', () => {
    const a = fakeEmbedding('Dry your dog’s ears after swimming');
    const b = fakeEmbedding('Dry your dog’s ears after swimming');
    const c = fakeEmbedding('Dog ears: dry them after a swim');
    const d = fakeEmbedding('Quarterly tax filing deadlines for small businesses');
    expect(a).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(a).toEqual(b);
    expect(Math.abs(cosine(a, a) - 1)).toBeLessThan(1e-9);
    expect(cosine(a, c)).toBeGreaterThan(cosine(a, d));
  });

  it('scripts the assistant: answer echoes the question, cites the first chunk, suggests booking on "book"', async () => {
    const p = new FakeProvider();
    const ctx = {
      question: 'Should I book a visit for his ears?',
      chunks: [{ articleId: 'a1', content: 'x' }],
      records: [],
    };
    const c = await p.complete({
      system: '# agent: assistant\n...',
      messages: [{ role: 'user', content: JSON.stringify(ctx) }],
    });
    expect(c.json).toMatchObject({
      answer: 'Scripted answer for: Should I book a visit for his ears?',
      citations: [{ articleId: 'a1' }],
      suggestBooking: true,
    });
    const noBook = await p.complete({
      system: '# agent: assistant',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            question: 'How much should he weigh?',
            chunks: [],
            records: [{ id: 'r1' }],
          }),
        },
      ],
    });
    expect(noBook.json).toMatchObject({ suggestBooking: false, citations: [{ recordId: 'r1' }] });
  });

  it('scripts triage: blood or breath → urgent, otherwise routine, 30 minutes', async () => {
    const p = new FakeProvider();
    const urgent = await p.complete({
      system: '# agent: triage',
      messages: [{ role: 'user', content: JSON.stringify({ reason: 'There is blood in his urine' }) }],
    });
    expect(urgent.json).toMatchObject({ urgency: 'urgent' });
    const routine = await p.complete({
      system: '# agent: triage',
      messages: [{ role: 'user', content: JSON.stringify({ reason: 'Annual check-up' }) }],
    });
    expect(routine.json).toMatchObject({ urgency: 'routine' });
  });

  it('scripts records structuring (first line = diagnosis) and summaries', async () => {
    const p = new FakeProvider();
    const draft = await p.complete({
      system: '# agent: records-structure',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({ rawNotes: 'Mild otitis externa, left ear\nDrops twice daily' }),
        },
      ],
    });
    expect(draft.json).toMatchObject({
      diagnosis: 'Mild otitis externa, left ear',
      medications: [{ durationDays: 7 }],
    });
    const summary = await p.complete({
      system: '# agent: records-summarize',
      messages: [
        { role: 'user', content: JSON.stringify({ petName: 'Max', diagnosis: 'Mild otitis externa' }) },
      ],
    });
    expect(summary.text).toContain('Max was seen today');
  });

  it('scripts the dashboard analysis: the first three figures as findings that quote their facts', async () => {
    const p = new FakeProvider();
    const figures = [
      { id: 'appointments', label: 'Appointments', facts: '12 in the last 30 days.' },
      { id: 'no_show_rate', label: 'No-show rate', facts: '8.0% in the last 30 days.' },
      { id: 'new_patients', label: 'New patients', facts: '3 in the last 30 days.' },
      { id: 'species_mix', label: 'Species mix', facts: 'Dogs 9 (75.0%).' },
    ];
    const request = {
      system: '# agent: dashboard-insights',
      messages: [{ role: 'user' as const, content: JSON.stringify({ period: '30 days', figures }) }],
    };
    const first = await p.complete(request);
    expect(first.json).toEqual({
      findings: figures.slice(0, 3).map((f) => ({
        headline: f.label,
        text: `${f.label}: ${f.facts}`,
        figure: f.id,
        tone: 'watch',
      })),
      followUps: ['Which vet saw the most appointments in the last 30 days?'],
    });
    expect((await p.complete(request)).json).toEqual(first.json);
    const empty = await p.complete({ system: '# agent: dashboard-insights', messages: [] });
    expect(empty.json).toMatchObject({ findings: [] });
  });

  it('scripts analytics: one tool call, then an answer quoting the tool result', async () => {
    const p = new FakeProvider();
    const tools = [{ name: 'countAppointments', description: 'd', parameters: { type: 'object' } as never }];
    const first = await p.complete({
      system: '# agent: analytics',
      messages: [{ role: 'user', content: JSON.stringify({ question: 'How many?', clinicId: 'c1' }) }],
      tools,
    });
    expect(first.toolCalls).toEqual([{ id: 'call-1', name: 'countAppointments', arguments: {} }]);
    const second = await p.complete({
      system: '# agent: analytics',
      messages: [
        { role: 'user', content: '{}' },
        { role: 'tool', toolCallId: 'call-1', name: 'countAppointments', content: '{"count":8}' },
      ],
      tools,
    });
    expect(second.text).toBe('Based on the data: {"count":8}');
  });

  it('scripts home care from the recorded medicines, diagnosis and follow-up', async () => {
    const p = new FakeProvider();
    const c = await p.complete({
      system: '# agent: home-care',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            petName: 'Max',
            records: [
              {
                kind: 'visit',
                data: {
                  diagnosis: 'Otitis externa',
                  medicines: [{ medicine: 'Surolan', dose: '3 drops twice daily' }],
                  'follow-up': '2026-11-12',
                },
              },
              { kind: 'medication', data: { medicine: 'Meloxicam', dose: '1 ml daily' } },
            ],
          }),
        },
      ],
    });
    expect(c.json).toMatchObject({
      found: 'The vet found otitis externa.',
      medicines: [
        'Surolan: 3 drops twice daily. Give it with a little food.',
        'Meloxicam: 1 ml daily. Give it with a little food.',
      ],
      comeBack: 'Please come back on 2026-11-12 for a check.',
    });
    const bare = await p.complete({
      system: '# agent: home-care',
      messages: [{ role: 'user', content: JSON.stringify({ petName: 'Max', records: [] }) }],
    });
    expect(bare.json).toMatchObject({ found: 'Max was checked over during the visit.', medicines: [] });
  });

  it('scripts visit prep: fasting for bloods, carrier for a cat, early arrival for a first visit, at most five lines', async () => {
    const p = new FakeProvider();
    const c = await p.complete({
      system: '# agent: visit-prep',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({ reason: 'Blood test', species: 'cat', firstVisit: true, records: [] }),
        },
      ],
    });
    const lines = (c.json as { lines: string[] }).lines;
    expect(lines[0]).toMatch(/No food from midnight/);
    expect(lines.some((line) => /carrier/.test(line))).toBe(true);
    expect(lines.some((line) => /ten minutes early/.test(line))).toBe(true);
    expect(lines.length).toBeLessThanOrEqual(5);
    const dog = await p.complete({
      system: '# agent: visit-prep',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            reason: 'Limping',
            species: 'dog',
            firstVisit: false,
            records: [{ kind: 'medication' }],
          }),
        },
      ],
    });
    const dogLines = (dog.json as { lines: string[] }).lines;
    expect(dogLines[0]).toMatch(/Bring the medicines/);
    expect(dogLines.some((line) => /short lead/.test(line))).toBe(true);
  });
});
