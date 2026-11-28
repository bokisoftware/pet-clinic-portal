import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  InvoiceSummaryResponse,
  ExtractResponse,
  WeightTrendResponse,
  Appointment,
  Patient,
  PetRecord,
} from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { clinic, vetUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import {
  appointment,
  invoiceDetail,
  invoiceSummary,
  patient,
  PET_ID,
  priceList,
} from '../../../../test-utils/vet-fixtures';
import { PatientDetailPage } from './PatientDetailPage';
import {
  handleCreateClientInvite,
  handleCreateRecord,
  handleGetAvailability,
  handleGetClinic,
  handleGetPatient,
  handleUpdatePatient,
  handleGetPatientSynopsis,
  handleListAppointments,
  handleListClinicStaff,
  handleListPetRecords,
  handleExtractRecords,
  handleGetPetWeightTrend,
  handleGetInvoice,
  handleGetPriceList,
  handleListPetInvoices,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';
import { petRecord } from '../../../../test-utils/records';
import type { RecordContent, RecordFields } from '../../../../test-utils/records.types';

const PATH = '/clinic/patients/:petId';
const ROUTE = `/clinic/patients/${toShortId(PET_ID)}`;

function record(id: string, content: RecordContent, fields: RecordFields = {}): PetRecord {
  return petRecord(content, { id, petId: PET_ID, clinicId: clinic.id, authorUserId: vetUser.id, ...fields });
}

const records: PetRecord[] = [
  record(
    'f1000000-0000-4000-8000-000000000001',
    { kind: 'vaccination', data: { vaccine: 'Rabies', nextDueAt: '2026-06-01' } },
    { occurredAt: '2025-06-01T10:00:00Z' },
  ),
  record(
    'f1000000-0000-4000-8000-000000000002',
    { kind: 'weight', data: { kg: 31.4 } },
    { occurredAt: '2026-05-01T10:00:00Z' },
  ),
  record('f1000000-0000-4000-8000-000000000003', { kind: 'note', data: { text: 'Nervous at the vet' } }),
];

const trend: WeightTrendResponse = {
  petId: PET_ID,
  points: 3,
  history: [
    { measuredAt: '2026-01-01T10:00:00Z', kg: 30 },
    { measuredAt: '2026-03-01T10:00:00Z', kg: 30.8 },
    { measuredAt: '2026-05-01T10:00:00Z', kg: 31.4 },
  ],
  slopeKgPerMonth: 0.35,
  slopePctPerMonth: 1.1,
  lastKg: 31.4,
  lastMeasuredAt: '2026-05-01T10:00:00Z',
  expectedKg: 30.9,
  deltaPct: 1.6,
  anomaly: true,
  projection: [
    { measuredAt: '2026-05-01T10:00:00Z', kg: 31.4 },
    { measuredAt: '2026-07-30T10:00:00Z', kg: 32.4 },
  ],
  verdict: 'gaining',
};

const visits: Appointment[] = [
  appointment('f2000000-0000-4000-8000-000000000001', {
    startsAt: '2026-06-20T09:00:00.000Z',
    endsAt: '2026-06-20T09:30:00.000Z',
    reason: 'Booster',
  }),
  appointment('f2000000-0000-4000-8000-000000000002', {
    startsAt: '2026-04-20T09:00:00.000Z',
    endsAt: '2026-04-20T09:30:00.000Z',
    status: 'completed',
    reason: 'Limping',
  }),
];

const invoices: InvoiceSummaryResponse[] = [
  invoiceSummary('f3000000-0000-4000-8000-000000000001', { number: 'INV-2026-0001', status: 'paid' }),
];

describe('PatientDetailPage', { timeout: 20000 }, () => {
  let current: Patient;
  let created: unknown[];
  let patched: unknown[];
  let extractResult: ExtractResponse;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
    current = patient(PET_ID);
    created = [];
    patched = [];
    extractResult = {
      records: [
        { kind: 'weight', occurredAt: '2025-02-01', data: { kg: 28.2 } },
        { kind: 'vaccination', occurredAt: '2025-03-01', data: { vaccine: 'DHPP' } },
      ],
      dropped: 2,
      sourceChars: 1200,
      truncated: true,
    };
    setSession('tok', vetUser);
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleGetPatient(() => HttpResponse.json(current)),
      handleUpdatePatient(async ({ request }) => {
        patched.push(await request.json());
        return HttpResponse.json(current);
      }),
      handleGetPatientSynopsis(() =>
        HttpResponse.json({ lines: ['Rabies booster is overdue', 'Gaining weight steadily'] }),
      ),
      handleListPetRecords(() => HttpResponse.json(records)),
      handleCreateRecord(async ({ request }) => {
        const body = await request.json();
        created.push(body);
        return HttpResponse.json(record('f1000000-0000-4000-8000-000000000099', body), {
          status: 201,
        });
      }),
      handleListAppointments(() => HttpResponse.json(visits)),
      handleGetPetWeightTrend(() => HttpResponse.json(trend)),
      handleListPetInvoices(() => HttpResponse.json(invoices)),
      handleGetInvoice(({ params }) =>
        HttpResponse.json(invoiceDetail(String(params['id']), { status: 'paid', number: 'INV-2026-0001' })),
      ),
      handleGetPriceList(() => HttpResponse.json(priceList)),
      handleExtractRecords(() => HttpResponse.json(extractResult)),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps the microchip and the owner email on the About tab', async () => {
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('tab-about'));
    const about = await screen.findByTestId('pet-about');
    expect(within(about).getByTestId('pet-microchip')).toHaveTextContent('941000012345678');
    expect(within(about).getByText('mia@example.com')).toHaveAttribute('href', 'mailto:mia@example.com');
    await user.click(screen.getByTestId('edit-pet-button'));
    const chip = await screen.findByTestId('pet-microchip-input');
    await user.clear(chip);
    await user.type(chip, '941000099999999');
    await user.click(screen.getByTestId('save-patient-button'));
    await waitFor(() => expect(patched).toEqual([expect.objectContaining({ microchip: '941000099999999' })]));
  });

  it('shows the patient header with owner contacts and the overview panels', async () => {
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByTestId('patient-name')).toHaveTextContent('Rex');
    const owner = screen.getByTestId('patient-owner');
    expect(within(owner).getByText('+381 60 123 4567')).toHaveAttribute('href', 'tel:+381601234567');
    expect(within(owner).queryByText('mia@example.com')).not.toBeInTheDocument();
    expect(screen.queryByText('941000012345678')).not.toBeInTheDocument();
    expect(await screen.findAllByTestId('brief-synopsis-line')).toHaveLength(2);
    const vaccination = await screen.findByTestId('patient-vaccination');
    expect(vaccination).toHaveTextContent('Rabies');
    expect(vaccination).toHaveTextContent('Overdue since');
    const upcoming = await screen.findAllByTestId('patient-upcoming-item');
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]).toHaveTextContent('Booster');
    expect(await screen.findByTestId('weight-latest')).toHaveTextContent('31.4 kg');
    expect(screen.queryByTestId('weight-slope')).not.toBeInTheDocument();
    expect(screen.getByTestId('weight-anomaly')).toHaveTextContent('expected 30.9 kg');
    expect(screen.getByText('Next 90 days')).toBeInTheDocument();
  });

  it('draws the weight history with its trend summary and legend', async () => {
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(
      await screen.findByRole('img', { name: 'Weight history with trend and projection' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('weight-latest')).toHaveTextContent('kg');
    expect(screen.getByRole('list', { name: 'Legend' })).toHaveTextContent('Measured');
  });

  it('books an appointment for this patient and opens it', async () => {
    server.use(
      handleListClinicStaff(() => HttpResponse.json([])),
      handleGetAvailability(() =>
        HttpResponse.json({ date: '', timezone: 'UTC', vetUserId: '', durationMinutes: 30, slots: [] }),
      ),
    );
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('book-appointment-button'));
    const sheet = await screen.findByTestId('vet-booking-dialog');
    expect(within(sheet).getByRole('heading', { name: 'Book Rex' })).toBeInTheDocument();
    await user.click(within(sheet).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('vet-booking-dialog')).not.toBeInTheDocument());
  });

  it('offers a portal invite only for an owner without portal access', async () => {
    const { user, unmount } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('patient-actions-button'));
    expect(screen.queryByTestId('invite-owner-button')).not.toBeInTheDocument();
    unmount();
    current = patient(PET_ID, { name: 'Rex' }, { portalActive: false });
    let invites = 0;
    server.use(
      handleCreateClientInvite(() => {
        invites += 1;
        return HttpResponse.json({
          path: '/portal/north-paws/activate?token=t',
          expiresAt: '2026-06-22T10:00:00.000Z',
        });
      }),
    );
    const second = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await second.user.click(await screen.findByTestId('patient-actions-button'));
    await second.user.click(await screen.findByTestId('invite-owner-button'));
    await screen.findByTestId('invite-link-input');
    await second.user.click(screen.getByTestId('copy-invite-button'));
    expect(await screen.findByTestId('patient-notice')).toHaveTextContent('Invite link copied');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/portal/north-paws/activate?token=t`);
    expect(invites).toBe(1);
  });

  it('shows an archived badge and empty panels for a patient without history', async () => {
    current = patient(PET_ID, {
      archivedAt: '2026-01-01T00:00:00Z',
      birthDate: null,
      breed: null,
      microchip: null,
    });
    server.use(
      handleListPetRecords(() => HttpResponse.json([])),
      handleListAppointments(() => HttpResponse.json([])),
      handleGetPetWeightTrend(() => HttpResponse.json({ ...trend, history: [], projection: [], points: 0 })),
    );
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByTestId('patient-archived')).toHaveTextContent('Archived');
    expect(await screen.findByText('No vaccinations recorded')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('patient-upcoming')).not.toBeInTheDocument());
    expect(await screen.findByText('No weights recorded')).toBeInTheDocument();
  });

  it('shows records as one timeline on the records tab and filters one category', async () => {
    const { user, router } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('tab-records'));
    expect(router.state.location.search).toBe('?tab=records');
    expect(await screen.findAllByTestId('record-item')).toHaveLength(3);
    expect(screen.getAllByTestId('record-group')).toHaveLength(1);
    await user.click(screen.getByTestId('record-category-measurements'));
    expect(router.state.location.search).toBe('?tab=records&category=measurements');
    await waitFor(() => expect(screen.getAllByTestId('record-item')).toHaveLength(1));
    expect(screen.queryByTestId('record-category-diagnostics')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('record-category-all'));
    await waitFor(() => expect(screen.getAllByTestId('record-item')).toHaveLength(3));
  });

  it('lists appointments newest first on the appointments tab', async () => {
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('all-appointments-link'));
    const rows = await screen.findAllByTestId('patient-appointment-row');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Booster'),
      expect.stringContaining('Limping'),
    ]);
  });

  it('opens an invoice in a sheet from the invoices tab and closes it again', async () => {
    const { user, router } = renderRoute(<PatientDetailPage />, {
      path: PATH,
      route: `${ROUTE}?tab=invoices`,
    });
    await user.click(await screen.findByTestId('patient-invoice-row'));
    expect(router.state.location.search).toContain('invoice=f3000000-0000-4000-8000-000000000001');
    const sheet = await screen.findByTestId('invoice-sheet');
    expect(await within(sheet).findByTestId('invoice-status')).toHaveTextContent('Paid');
    expect(within(sheet).getByText('INV-2026-0001')).toBeInTheDocument();
    await user.click(within(sheet).getByTestId('close-invoice-button'));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=invoices'));
  });

  it('opens the invoice as a full-screen sheet with a back arrow on a phone', async () => {
    setPhone(true);
    const { user, router } = renderRoute(<PatientDetailPage />, {
      path: PATH,
      route: `${ROUTE}?tab=invoices&invoice=f3000000-0000-4000-8000-000000000001`,
    });
    const sheet = await screen.findByTestId('invoice-sheet');
    await user.click(within(sheet).getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=invoices'));
  });

  it('adds a note record from the add record dialog', async () => {
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('add-record-button'));
    await user.selectOptions(await screen.findByTestId('record-kind-select'), 'note');
    await user.type(screen.getByTestId('record-note-input'), 'Calm today');
    await user.click(screen.getByTestId('save-record-button'));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]).toMatchObject({ kind: 'note', data: { text: 'Calm today' } });
  });

  it('imports the selected records read from a document', async () => {
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('patient-actions-button'));
    await user.click(await screen.findByTestId('import-records-button'));
    const sheet = await screen.findByTestId('record-import-sheet');
    await user.click(within(sheet).getByTestId('read-document-button'));
    expect(await within(sheet).findByTestId('import-error')).toHaveTextContent('Choose a PDF or text file');
    const file = new File(['%PDF-1.4 history'], 'history.pdf', { type: 'application/pdf' });
    await user.upload(within(sheet).getByTestId('import-file-input'), file);
    expect(within(sheet).getByTestId('import-file-name')).toHaveTextContent('history.pdf');
    await user.click(within(sheet).getByTestId('read-document-button'));
    const candidates = await within(sheet).findAllByTestId('import-candidate');
    expect(candidates).toHaveLength(2);
    expect(within(sheet).getByTestId('import-dropped')).toHaveTextContent('2 entries skipped');
    expect(within(sheet).getByTestId('import-truncated')).toBeInTheDocument();
    await user.click(candidates[1]!);
    await user.click(within(sheet).getByTestId('add-selected-records-button'));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]).toMatchObject({ kind: 'weight', data: { kg: 28.2 } });
    expect(await screen.findByText('1 record added')).toBeInTheDocument();
  });

  it('reports an empty extraction and a file that is too large', async () => {
    extractResult = { records: [], dropped: 0, sourceChars: 10, truncated: false };
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('patient-actions-button'));
    await user.click(await screen.findByTestId('import-records-button'));
    const sheet = await screen.findByTestId('record-import-sheet');
    server.use(handleExtractRecords(() => problem(413, 'The file is larger than 5 MB'), { once: true }));
    await user.upload(
      within(sheet).getByTestId('import-file-input'),
      new File(['x'], 'big.pdf', { type: 'application/pdf' }),
    );
    await user.click(within(sheet).getByTestId('read-document-button'));
    expect(await within(sheet).findByTestId('import-error')).toHaveTextContent('larger than 5 MB');
    await user.upload(
      within(sheet).getByTestId('import-file-input'),
      new File(['notes'], 'notes.txt', { type: 'text/plain' }),
    );
    await user.click(within(sheet).getByTestId('read-document-button'));
    expect(await within(sheet).findByTestId('import-no-records')).toBeInTheDocument();
    await user.click(within(sheet).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('record-import-sheet')).not.toBeInTheDocument());
  });

  it('shows the photo without any upload control', async () => {
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByTestId('view-photo-button')).toBeInTheDocument();
    expect(screen.queryByTestId('photo-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('upload-photo-button')).not.toBeInTheDocument();
  });

  it('offers a retry when the patient cannot be loaded', async () => {
    server.use(handleGetPatient(() => problem(404, 'No such patient')));
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByText('This patient could not be loaded.')).toBeInTheDocument();
  });
});
