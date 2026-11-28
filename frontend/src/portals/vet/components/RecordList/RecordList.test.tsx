import { screen, within } from '@testing-library/react';
import { renderRoute } from '../../../../test-utils/router';
import { describe, expect, it } from 'vitest';
import type { PetRecord } from '../../../../api/generated';
import { RecordList } from './RecordList';
import { petRecord } from '../../../../test-utils/records';
import type { RecordContent, RecordFields } from '../../../../test-utils/records.types';

function record(id: string, content: RecordContent, fields: RecordFields = {}): PetRecord {
  return petRecord(content, {
    id,
    petId: '66666666-6666-4666-8666-666666666666',
    clinicId: '22222222-2222-4222-8222-222222222222',
    authorUserId: '33333333-3333-4333-8333-333333333333',
    ...fields,
  });
}

const records: PetRecord[] = [
  record(
    'r1',
    {
      kind: 'visit',
      data: {
        diagnosis: 'Otitis externa',
        medications: [
          { name: 'Otomax', dosage: '5 drops twice a day', durationDays: 7 },
          { name: 'Meloxicam', dosage: '0.5 ml daily' },
        ],
        followUpAt: '2026-05-15',
      },
    },
    { occurredAt: '2026-05-01T10:00:00Z', summary: 'Ear infection, drops prescribed' },
  ),
  record('r2', { kind: 'weight', data: { kg: 31.4 } }, { occurredAt: '2026-02-01T10:00:00Z' }),
  record('r3', { kind: 'vaccination', data: { vaccine: 'Rabies' } }, { occurredAt: '2025-11-01T10:00:00Z' }),
];

describe('RecordList', () => {
  it('describes each record with its kind, medications, follow-up and summary', () => {
    renderRoute(<RecordList records={records} testId="records" />);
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
    renderRoute(<RecordList records={records} groupByYear itemTestId="row" />);
    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getByText('2025')).toBeInTheDocument();
    expect(screen.getAllByTestId('row')).toHaveLength(3);
  });
});
