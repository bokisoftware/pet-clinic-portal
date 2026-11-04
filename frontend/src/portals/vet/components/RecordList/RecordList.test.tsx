import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PetRecord } from '../../../../api/generated/portal';
import { RecordList } from './RecordList';

function record(id: string, over: Partial<PetRecord>): PetRecord {
  return {
    id,
    petId: '66666666-6666-4666-8666-666666666666',
    clinicId: '22222222-2222-4222-8222-222222222222',
    authorUserId: '33333333-3333-4333-8333-333333333333',
    kind: 'note',
    occurredAt: '2026-03-01T10:00:00Z',
    data: { text: 'Friendly' },
    summary: null,
    explainable: false,
    createdAt: '2026-03-01T10:00:00Z',
    ...over,
  };
}

const records: PetRecord[] = [
  record('r1', {
    kind: 'visit',
    occurredAt: '2026-05-01T10:00:00Z',
    data: {
      diagnosis: 'Otitis externa',
      medications: [
        { name: 'Otomax', dosage: '5 drops twice a day', durationDays: 7 },
        { name: 'Meloxicam', dosage: '0.5 ml daily' },
      ],
      followUpAt: '2026-05-15',
    },
    summary: 'Ear infection, drops prescribed',
  }),
  record('r2', { kind: 'weight', occurredAt: '2026-02-01T10:00:00Z', data: { kg: 31.4 } }),
  record('r3', { kind: 'vaccination', occurredAt: '2025-11-01T10:00:00Z', data: { vaccine: 'Rabies' } }),
];

describe('RecordList', () => {
  it('describes each record with its kind, medications, follow-up and summary', () => {
    render(<RecordList records={records} testId="records" />);
    const items = screen.getAllByTestId('record-item');
    expect(items.map((i) => i.getAttribute('data-kind'))).toEqual(['visit', 'weight', 'vaccination']);
    const visit = within(items[0]!);
    expect(visit.getByTestId('record-text')).toHaveTextContent('Otitis externa');
    expect(visit.getByText('Otomax: 5 drops twice a day, 7 days')).toBeInTheDocument();
    expect(visit.getByText('Meloxicam: 0.5 ml daily')).toBeInTheDocument();
    expect(visit.getByText(/^Follow-up/)).toBeInTheDocument();
    expect(visit.getByTestId('record-summary')).toHaveTextContent('Ear infection');
    expect(within(items[1]!).getByTestId('record-text')).toHaveTextContent('31.4 kg');
    expect(screen.queryByText('2026')).not.toBeInTheDocument();
  });

  it('groups records under a year heading when asked', () => {
    render(<RecordList records={records} groupByYear itemTestId="row" />);
    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getByText('2025')).toBeInTheDocument();
    expect(screen.getAllByTestId('row')).toHaveLength(3);
  });
});
