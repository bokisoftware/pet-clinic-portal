import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { RecordItem } from '../../api/types';
import { RecordTimeline } from '.';

const base = {
  petId: 'p1',
  clinicId: 'c1',
  authorUserId: 'v1',
  occurredAt: '2026-05-04T10:00:00.000Z',
  createdAt: '2026-05-04T10:00:00.000Z',
  summary: null,
};

const records: RecordItem[] = [
  { ...base, id: 'r1', kind: 'visit', data: { diagnosis: 'Otitis', medications: [] }, summary: 'Ear drops' },
  { ...base, id: 'r2', kind: 'weight', data: { kg: 12.5 } },
  { ...base, id: 'r3', kind: 'medication', data: { name: 'Drops', dosage: '2/day', durationDays: 7 } },
  { ...base, id: 'r4', kind: 'note', data: { text: 'Calm patient' } },
  { ...base, id: 'r5', kind: 'vaccination', data: { vaccine: 'Rabies' } },
];

describe('RecordTimeline', () => {
  it('shows a loading state', () => {
    render(<RecordTimeline records={undefined} isPending isError={false} onRetry={vi.fn()} />);
    expect(screen.getByRole('status', { name: 'Loading records' })).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    const onRetry = vi.fn();
    render(<RecordTimeline records={undefined} isPending={false} isError onRetry={onRetry} />);
    expect(screen.getByText('Records could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('retry-button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows an empty message for no records', () => {
    render(<RecordTimeline records={[]} isPending={false} isError={false} onRetry={vi.fn()} />);
    expect(screen.getByTestId('record-timeline-empty')).toHaveTextContent('No records');
  });

  it('describes each record by kind with an optional summary', () => {
    render(<RecordTimeline records={records} isPending={false} isError={false} onRetry={vi.fn()} />);
    const items = screen.getAllByTestId('record-item');
    expect(items.map((i) => i.getAttribute('data-kind'))).toEqual([
      'visit',
      'weight',
      'medication',
      'note',
      'vaccination',
    ]);
    expect(screen.getAllByTestId('record-text').map((t) => t.textContent)).toEqual([
      'Otitis',
      '12.5 kg',
      'Drops: 2/day for 7 days',
      'Calm patient',
      'Rabies',
    ]);
    expect(within(items[0]!).getByTestId('record-summary')).toHaveTextContent('Ear drops');
    expect(screen.getAllByTestId('record-summary')).toHaveLength(1);
  });
});
