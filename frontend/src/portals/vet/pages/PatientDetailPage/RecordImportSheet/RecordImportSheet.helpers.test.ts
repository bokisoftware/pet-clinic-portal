import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handleCreateRecord } from '../../../../../api/generated/msw.gen';
import { server } from '../../../../../test-utils/msw';
import { problem } from '../../../../../test-utils/problems';
import { petRecord } from '../../../../../test-utils/records';
import type { RecordCandidate } from '../../../lib/patientRecords.types';
import { addRecords, ImportStopped, importFailure } from './RecordImportSheet.helpers';

const PET_ID = '66666666-6666-4666-8666-666666666666';
const note = (text: string): RecordCandidate => ({
  kind: 'note',
  occurredAt: '2026-03-01T12:00:00.000Z',
  input: { kind: 'note', occurredAt: '2026-03-01T12:00:00.000Z', data: { text } },
});

describe('addRecords', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => server.resetHandlers());

  it('adds the chosen records in order and reports each one', async () => {
    server.use(
      handleCreateRecord(() =>
        HttpResponse.json(petRecord({ kind: 'note', data: { text: 'a' } }), { status: 201 }),
      ),
    );
    const added: number[] = [];
    const count = await addRecords(PET_ID, [note('a'), note('b'), note('c')], [0, 2], (index) =>
      added.push(index),
    );
    expect(count).toBe(2);
    expect(added).toEqual([0, 2]);
  });

  it('stops at the first failure and says how many were added', async () => {
    server.use(
      handleCreateRecord(
        () => HttpResponse.json(petRecord({ kind: 'note', data: { text: 'a' } }), { status: 201 }),
        {
          once: true,
        },
      ),
      handleCreateRecord(() => problem(403, 'Pet is archived')),
    );
    const error = await addRecords(PET_ID, [note('a'), note('b')], [0, 1], () => undefined).catch(
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(ImportStopped);
    expect(importFailure(error)).toBe('1 added. The next one failed: Pet is archived');
    expect(importFailure(new ImportStopped(0, new Error('x')))).toBe('Saving failed.');
  });
});
