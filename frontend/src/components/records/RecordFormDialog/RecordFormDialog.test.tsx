import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateRecordBody } from '../../../api/generated';
import {
  handleCreateRecord,
  handleRefineNotes,
  handleSearchMedications,
} from '../../../api/generated/msw.gen';
import { server } from '../../../test-utils/msw';
import { problem } from '../../../test-utils/problems';
import { petRecord } from '../../../test-utils/records';
import { renderWithProviders } from '../../../test-utils/render';
import { RecordFormDialog } from '.';
import { toRecordInput } from './RecordFormDialog.helpers';
import type { RecordFormValues } from './RecordFormDialog.types';

const OWNER_KINDS = ['weight', 'medication', 'note'] as const;
const VET_KINDS = ['vaccination', 'visit', 'weight', 'medication', 'note'] as const;

const base: RecordFormValues = {
  kind: 'vaccination',
  occurredAt: '2026-06-15T10:00',
  shared: false,
  kg: '',
  vaccine: '',
  nextDueAt: '',
  name: '',
  dosage: '',
  durationDays: '',
  diagnosis: '',
  medications: [],
  followUpAt: '',
  text: '',
  test: '',
  result: '',
  unit: '',
  referenceRange: '',
  flag: '',
  modality: 'xray',
  region: '',
  findings: '',
  procedure: '',
  notes: '',
  substance: '',
  reaction: '',
  severity: 'moderate',
};

const PET_ID = '66666666-6666-4666-8666-666666666666';

describe('RecordFormDialog', { timeout: 20000 }, () => {
  let saved: CreateRecordBody[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    saved = [];
    server.use(
      handleCreateRecord(async ({ request }) => {
        saved.push(await request.json());
        return HttpResponse.json(petRecord({ kind: 'note', data: { text: 'saved' } }), { status: 201 });
      }),
      handleRefineNotes({ body: { refined: 'Bright, alert and responsive. Eating well.' } }),
      handleSearchMedications({ body: [] }),
    );
  });
  afterEach(() => server.resetHandlers());

  it('maps lab, imaging, procedure and allergy values to their payloads', () => {
    expect(
      toRecordInput({
        ...base,
        kind: 'lab',
        test: ' ALT ',
        result: '210',
        unit: 'U/L',
        referenceRange: '10-125',
        flag: 'high',
      }).data,
    ).toEqual({ test: 'ALT', result: '210', unit: 'U/L', referenceRange: '10-125', flag: 'high' });
    expect(toRecordInput({ ...base, kind: 'lab', test: 'ALT', result: '20' }).data).toEqual({
      test: 'ALT',
      result: '20',
    });
    expect(toRecordInput({ ...base, kind: 'imaging', region: 'Thorax', findings: 'Clear' }).data).toEqual({
      modality: 'xray',
      region: 'Thorax',
      findings: 'Clear',
    });
    expect(toRecordInput({ ...base, kind: 'procedure', procedure: 'Dental', notes: ' ' }).data).toEqual({
      procedure: 'Dental',
    });
    expect(
      toRecordInput({ ...base, kind: 'procedure', procedure: 'Dental', notes: 'Two teeth' }).data,
    ).toEqual({
      procedure: 'Dental',
      notes: 'Two teeth',
    });
    expect(
      toRecordInput({ ...base, kind: 'allergy', substance: 'Penicillin', severity: 'severe' }).data,
    ).toEqual({
      substance: 'Penicillin',
      severity: 'severe',
    });
    expect(
      toRecordInput({ ...base, kind: 'allergy', substance: 'Penicillin', reaction: 'Hives' }).data,
    ).toEqual({ substance: 'Penicillin', severity: 'moderate', reaction: 'Hives' });
  });

  it('refines a note with AI and saves the refined text', async () => {
    renderWithProviders(
      <RecordFormDialog
        open
        kinds={['note', 'imaging', 'procedure']}
        petId={PET_ID}
        canRefine
        onClose={() => undefined}
      />,
    );
    const user = userEvent.setup();
    expect(screen.getByTestId('refine-with-ai-button')).toBeDisabled();
    await user.type(screen.getByTestId('record-note-input'), 'bar, eating well');
    await user.click(screen.getByTestId('refine-with-ai-button'));
    await screen.findByTestId('refined-note-input');
    await user.click(screen.getByTestId('refine-accept'));
    expect(screen.getByTestId('record-note-input')).toHaveValue('Bright, alert and responsive. Eating well.');
    await user.click(screen.getByTestId('save-record-button'));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({
      data: { text: 'Bright, alert and responsive. Eating well.' },
    });
    await user.selectOptions(screen.getByTestId('record-kind-select'), 'imaging');
    await user.type(screen.getByTestId('record-imaging-findings-input'), 'clear lungs');
    await user.click(screen.getByTestId('refine-with-ai-button'));
    await user.click(await screen.findByTestId('refine-keep-mine'));
    expect(screen.getByTestId('record-imaging-findings-input')).toHaveValue('clear lungs');
    await user.selectOptions(screen.getByTestId('record-kind-select'), 'procedure');
    expect(screen.getByTestId('refine-with-ai-button')).toBeDisabled();
  });

  it('records a lab result with its flag through the form', async () => {
    renderWithProviders(
      <RecordFormDialog open kinds={['lab', 'allergy']} petId={PET_ID} onClose={() => undefined} />,
    );
    const user = userEvent.setup();
    await user.type(screen.getByTestId('record-lab-test-input'), 'Glucose');
    await user.type(screen.getByTestId('record-lab-result-input'), '180');
    await user.selectOptions(screen.getByTestId('record-lab-flag-select'), 'high');
    await user.click(screen.getByTestId('save-record-button'));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({
      kind: 'lab',
      data: { test: 'Glucose', result: '180', flag: 'high' },
    });
  });

  it('maps every kind to its API payload, with optional dates and days left out when empty', () => {
    expect(toRecordInput({ ...base, kind: 'weight', kg: '32.5' })).toMatchObject({
      kind: 'weight',
      data: { kg: 32.5 },
    });
    expect(toRecordInput({ ...base, kind: 'medication', name: 'Drops', dosage: '5/day' }).data).toEqual({
      name: 'Drops',
      dosage: '5/day',
    });
    expect(toRecordInput({ ...base, kind: 'note', text: ' Itchy ' })).toMatchObject({
      kind: 'note',
      data: { text: 'Itchy' },
    });
    expect(toRecordInput({ ...base, vaccine: ' Rabies ', nextDueAt: '2027-06-15' })).toMatchObject({
      kind: 'vaccination',
      data: { vaccine: 'Rabies', nextDueAt: '2027-06-15' },
    });
    expect(
      toRecordInput({
        ...base,
        kind: 'visit',
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day', durationDays: '' }],
        followUpAt: '2026-06-29',
      }),
    ).toMatchObject({
      kind: 'visit',
      data: {
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day' }],
        followUpAt: '2026-06-29',
      },
    });
  });

  it('offers only the kinds it is given and starts on the first', () => {
    renderWithProviders(<RecordFormDialog open kinds={OWNER_KINDS} petId={PET_ID} onClose={vi.fn()} />);
    const options = [...screen.getByTestId('record-kind-select').querySelectorAll('option')].map(
      (option) => option.value,
    );
    expect(options).toEqual(['weight', 'medication', 'note']);
    expect(screen.getByTestId('record-kg-input')).toBeInTheDocument();
  });

  it('validates before submitting and switches fields with the kind', async () => {
    renderWithProviders(<RecordFormDialog open kinds={OWNER_KINDS} petId={PET_ID} onClose={vi.fn()} />);
    await userEvent.click(screen.getByTestId('save-record-button'));
    expect(await screen.findByText('Required')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByTestId('record-kind-select'), 'note');
    await userEvent.type(screen.getByTestId('record-note-input'), 'Ate well');
    await userEvent.click(screen.getByTestId('save-record-button'));
    await waitFor(() =>
      expect(saved).toContainEqual(expect.objectContaining({ kind: 'note', data: { text: 'Ate well' } })),
    );
  });

  it('adds and removes visit medication rows', async () => {
    renderWithProviders(<RecordFormDialog open kinds={VET_KINDS} petId={PET_ID} onClose={vi.fn()} />);
    await userEvent.selectOptions(screen.getByTestId('record-kind-select'), 'visit');
    await userEvent.type(screen.getByTestId('record-diagnosis-input'), 'Otitis externa');
    await userEvent.click(screen.getByTestId('add-medication-button'));
    await userEvent.click(screen.getByTestId('add-medication-button'));
    await userEvent.click(screen.getAllByTestId('remove-medication-button')[1]!);
    expect(screen.getAllByTestId('visit-medication-row')).toHaveLength(1);
    await userEvent.type(screen.getByTestId('visit-medication-name-input'), 'Otic drops');
    await userEvent.type(screen.getByTestId('visit-medication-dosage-input'), '5 drops twice daily');
    await userEvent.type(screen.getByTestId('visit-medication-days-input'), '7');
    await userEvent.click(screen.getByTestId('save-record-button'));
    await waitFor(() =>
      expect(saved).toContainEqual(
        expect.objectContaining({
          kind: 'visit',
          data: expect.objectContaining({
            medications: [{ name: 'Otic drops', dosage: '5 drops twice daily', durationDays: 7 }],
          }),
        }),
      ),
    );
  });

  it('shows API field errors on the matching field', async () => {
    server.use(
      handleCreateRecord(() =>
        problem(400, 'bad', [{ path: 'occurredAt', message: 'Cannot be in the future' }]),
      ),
    );
    renderWithProviders(<RecordFormDialog open kinds={OWNER_KINDS} petId={PET_ID} onClose={vi.fn()} />);
    await userEvent.type(screen.getByTestId('record-kg-input'), '30');
    await userEvent.click(screen.getByTestId('save-record-button'));
    expect(await screen.findByText('Cannot be in the future')).toBeInTheDocument();
  });

  it('submits a medication with its days and closes', async () => {
    const onClose = vi.fn();
    renderWithProviders(<RecordFormDialog open kinds={['medication']} petId={PET_ID} onClose={onClose} />);
    await userEvent.type(screen.getByTestId('record-medication-name-input'), 'Drops');
    await userEvent.type(screen.getByTestId('record-dosage-input'), '2/day');
    await userEvent.type(screen.getByTestId('record-duration-input'), '5');
    await userEvent.click(screen.getByTestId('save-record-button'));
    await waitFor(() =>
      expect(saved).toContainEqual(
        expect.objectContaining({
          kind: 'medication',
          data: { name: 'Drops', dosage: '2/day', durationDays: 5 },
        }),
      ),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('puts server field errors on the matching field', async () => {
    server.use(
      handleCreateRecord(() => problem(400, 'Invalid', [{ path: 'data.text', message: 'Too long' }])),
    );
    renderWithProviders(<RecordFormDialog open kinds={['note']} petId={PET_ID} onClose={vi.fn()} />);
    await userEvent.type(screen.getByTestId('record-note-input'), 'Itchy');
    await userEvent.click(screen.getByTestId('save-record-button'));
    expect(await screen.findByText('Too long')).toBeInTheDocument();
    expect(screen.queryByTestId('record-form-error')).not.toBeInTheDocument();
  });

  it('shows the API message without details and a generic one for unmapped details', async () => {
    server.use(
      handleCreateRecord(() => problem(403, 'Pet is archived'), { once: true }),
      handleCreateRecord(() => problem(400, 'Invalid', [{ path: 'data.medications.0', message: 'Bad' }])),
    );
    renderWithProviders(<RecordFormDialog open kinds={['note']} petId={PET_ID} onClose={vi.fn()} />);
    await userEvent.type(screen.getByTestId('record-note-input'), 'Itchy');
    await userEvent.click(screen.getByTestId('save-record-button'));
    expect(await screen.findByTestId('record-form-error')).toHaveTextContent('Pet is archived');
    await userEvent.click(screen.getByTestId('save-record-button'));
    await waitFor(() =>
      expect(screen.getByTestId('record-form-error')).toHaveTextContent(
        'Saving failed. Check the fields and try again.',
      ),
    );
  });
});
