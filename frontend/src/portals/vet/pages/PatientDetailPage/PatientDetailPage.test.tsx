import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceSummaryResponse } from '../../../../api/generated/billing';
import type { ExtractResponse, WeightTrendResponse } from '../../../../api/generated/insights';
import type { Appointment, Patient, PetRecord } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { clinic, vetUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import {
  appointment,
  invoiceDetail,
  invoicePage,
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
  handleGetPatientSynopsis,
  handleListAppointments,
  handleListClinicStaff,
  handleListPetRecords,
  handleReplacePatientPhoto,
} from '../../../../api/generated/portal/msw.gen';
import { handleExtractRecords, handleGetPetWeightTrend } from '../../../../api/generated/insights/msw.gen';
import {
  handleGetInvoice,
  handleGetPriceList,
  handleListInvoices,
} from '../../../../api/generated/billing/msw.gen';

const PATH = '/clinic/patients/:petId';
const ROUTE = `/clinic/patients/${toShortId(PET_ID)}`;

function record(id: string, over: Partial<PetRecord>): PetRecord {
  return {
    id,
    petId: PET_ID,
    clinicId: clinic.id,
    authorUserId: vetUser.id,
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
  record('f1000000-0000-4000-8000-000000000001', {
    kind: 'vaccination',
    occurredAt: '2025-06-01T10:00:00Z',
    data: { vaccine: 'Rabies', nextDueAt: '2026-06-01' },
  }),
  record('f1000000-0000-4000-8000-000000000002', {
    kind: 'weight',
    occurredAt: '2026-05-01T10:00:00Z',
    data: { kg: 31.4 },
  }),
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
  let extractResult: ExtractResponse;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
    current = patient(PET_ID);
    created = [];
    extractResult = {
      records: [
        { kind: 'weight', occurredAt: '2025-02-01', data: { kg: 28.2 } },
        { kind: 'vaccination', occurredAt: '2025-03-01', data: { vaccine: 'DHPP' } },
        {
          kind: 'unknown',
          occurredAt: '2025-03-01',
          data: {},
        } as unknown as ExtractResponse['records'][number],
      ],
      dropped: 1,
      sourceChars: 1200,
      truncated: true,
    };
    setSession('tok', vetUser);
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleGetPatient(() => HttpResponse.json(current)),
      handleGetPatientSynopsis(() =>
        HttpResponse.json({ lines: ['Rabies booster is overdue', 'Gaining weight steadily'] }),
      ),
      handleListPetRecords(() => HttpResponse.json(records)),
      handleCreateRecord(async ({ request }) => {
        const body = await request.json();
        created.push(body);
        return HttpResponse.json(record('f1000000-0000-4000-8000-000000000099', body as Partial<PetRecord>), {
          status: 201,
        });
      }),
      handleListAppointments(() => HttpResponse.json(visits)),
      handleGetPetWeightTrend(() => HttpResponse.json(trend)),
      handleListInvoices(() => HttpResponse.json(invoicePage(invoices))),
      handleGetInvoice(({ params }) =>
        HttpResponse.json(invoiceDetail(String(params['id']), { status: 'paid', number: 'INV-2026-0001' })),
      ),
      handleGetPriceList(() => HttpResponse.json(priceList)),
      handleExtractRecords(() => HttpResponse.json(extractResult)),
      handleReplacePatientPhoto(() =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION',
              message: 'Bad image',
              details: [{ path: 'file', message: 'Not an image' }],
            },
          },
          { status: 400 },
        ),
      ),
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

  it('shows the patient header with owner contacts and the overview panels', async () => {
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByTestId('patient-name')).toHaveTextContent('Rex');
    const owner = screen.getByTestId('patient-owner');
    expect(within(owner).getByText('+381 60 123 4567')).toHaveAttribute('href', 'tel:+381601234567');
    expect(within(owner).getByText('mia@example.com')).toHaveAttribute('href', 'mailto:mia@example.com');
    expect(screen.getByText('941000012345678')).toBeInTheDocument();
    expect(await screen.findAllByTestId('brief-synopsis-line')).toHaveLength(2);
    const vaccination = await screen.findByTestId('patient-vaccination');
    expect(vaccination).toHaveTextContent('Rabies');
    expect(vaccination).toHaveTextContent('Overdue since');
    const upcoming = await screen.findAllByTestId('patient-upcoming-item');
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]).toHaveTextContent('Booster');
    expect(await screen.findByTestId('weight-latest')).toHaveTextContent('31.4 kg');
    expect(screen.getByTestId('weight-slope')).toHaveTextContent('Gaining');
    expect(screen.getByTestId('weight-anomaly')).toHaveTextContent('expected 30.9 kg');
    expect(screen.getByText('Next 90 days')).toBeInTheDocument();
  });

  it('shows a hover tip with the weight of the nearest measured point', async () => {
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    const chart = await screen.findByRole(
      'img',
      { name: 'Weight history with trend and projection' },
      { timeout: 5000 },
    );
    fireEvent.pointerMove(chart, { clientX: 0 });
    expect(await screen.findByText('30 kg')).toBeInTheDocument();
    fireEvent.pointerLeave(chart);
    await waitFor(() => expect(screen.queryByText('30 kg')).not.toBeInTheDocument());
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
    server.use(
      handleCreateClientInvite(() =>
        HttpResponse.json({
          path: '/portal/north-paws/activate?token=t',
          expiresAt: '2026-06-22T10:00:00.000Z',
        }),
      ),
    );
    const second = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await second.user.click(await screen.findByTestId('patient-actions-button'));
    await second.user.click(await screen.findByTestId('invite-owner-button'));
    await screen.findByTestId('invite-link-input');
    await second.user.click(screen.getByTestId('copy-invite-button'));
    expect(await screen.findByTestId('patient-notice')).toHaveTextContent('Invite link copied');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/portal/north-paws/activate?token=t`);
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
    expect(await screen.findByText('No upcoming appointments')).toBeInTheDocument();
    expect(await screen.findByText('No weights recorded')).toBeInTheDocument();
  });

  it('groups records by category on the records tab and filters one category', async () => {
    const { user, router } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    await user.click(await screen.findByTestId('tab-records'));
    expect(router.state.location.search).toBe('?tab=records');
    expect(await screen.findAllByTestId('record-item')).toHaveLength(3);
    expect(screen.getAllByTestId('record-group')).toHaveLength(3);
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
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(within(sheet).getByTestId('import-file-input'), big);
    expect(within(sheet).getByTestId('import-error')).toHaveTextContent('Larger than 5 MB');
    await user.upload(
      within(sheet).getByTestId('import-file-input'),
      new File(['notes'], 'notes.txt', { type: 'text/plain' }),
    );
    await user.click(within(sheet).getByTestId('read-document-button'));
    expect(await within(sheet).findByTestId('import-no-records')).toBeInTheDocument();
    await user.click(within(sheet).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('record-import-sheet')).not.toBeInTheDocument());
  });

  it('shows the photo upload error from the server and rejects files over 5 MB', async () => {
    const { user } = renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    const input = await screen.findByTestId('photo-input');
    await user.upload(input, new File(['png'], 'rex.png', { type: 'image/png' }));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Not an image');
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Larger than 5 MB');
    await user.click(within(screen.getByTestId('photo-error')).getByRole('button'));
    await waitFor(() => expect(screen.queryByTestId('photo-error')).not.toBeInTheDocument());
  });

  it('offers a retry when the patient cannot be loaded', async () => {
    server.use(
      handleGetPatient(() =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'No such patient' } }, { status: 404 }),
      ),
    );
    renderRoute(<PatientDetailPage />, { path: PATH, route: ROUTE });
    expect(await screen.findByText('This patient could not be loaded.')).toBeInTheDocument();
  });
});
