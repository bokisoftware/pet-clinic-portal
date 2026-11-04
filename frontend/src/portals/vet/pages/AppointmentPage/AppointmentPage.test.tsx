import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceSummaryResponse } from '../../../../api/generated/billing';
import {
  type Appointment,
  type AppointmentBrief,
  type Me,
  type PetRecord,
  type VisitData,
  type CreateRecordBody,
} from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { clinic, managerUser, vetUser } from '../../../../test-utils/fixtures';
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
import { AppointmentPage } from './AppointmentPage';
import {
  handleCreateRecord,
  handleDraftHomeCare,
  handleGetAppointment,
  handleGetAppointmentBrief,
  handleGetAppointmentSynopsis,
  handleGetClinic,
  handleGetPatient,
  handleMarkAppointmentNoShow,
  handleRefineNotes,
  handleStructureVisitNotes,
  handleCancelAppointment,
  handleCompleteAppointment,
  handleConfirmAppointment,
} from '../../../../api/generated/portal/msw.gen';
import {
  handleGetInvoice,
  handleGetPriceList,
  handleListInvoices,
} from '../../../../api/generated/billing/msw.gen';
import { type PostedAction, type ResolverInfo } from './AppointmentPage.test.types';

const ID = 'a1000000-0000-4000-8000-000000000001';
const PATH = '/clinic/appointments/:appointmentId';
const ROUTE = `/clinic/appointments/${toShortId(ID)}`;

function brief(of: Appointment): AppointmentBrief {
  return {
    appointment: of,
    reason: of.reason,
    triageNote: of.triageNote,
    urgency: of.urgency,
    lastRecords: [
      {
        id: 'a2000000-0000-4000-8000-000000000001',
        petId: PET_ID,
        clinicId: clinic.id,
        authorUserId: vetUser.id,
        kind: 'note',
        occurredAt: '2026-05-01T10:00:00Z',
        data: { text: 'Shy with strangers' },
        summary: null,
        explainable: false,
        createdAt: '2026-05-01T10:00:00Z',
      },
    ],
    dueVaccinations: [
      {
        recordId: 'a2000000-0000-4000-8000-000000000002',
        vaccine: 'Rabies',
        nextDueAt: '2026-06-01',
        overdue: true,
      },
    ],
    lastWeight: { kg: 31.4, occurredAt: '2026-05-01T10:00:00Z', trend: 'up', deltaKg: 0.6 },
  };
}

describe('AppointmentPage', { timeout: 20000 }, () => {
  let current: Appointment;
  let posted: PostedAction[];
  let invoices: InvoiceSummaryResponse[];

  function renderAs(user: Me, route = ROUTE) {
    setSession('tok', user);
    return renderRoute(<AppointmentPage />, { path: PATH, route });
  }

  function action(name: string, status: Appointment['status']) {
    return async ({ request }: ResolverInfo) => {
      const text = await request.text();
      posted.push({ action: name, body: text ? JSON.parse(text) : null });
      current = { ...current, status };
      return HttpResponse.json(current);
    };
  }

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    posted = [];
    invoices = [
      invoiceSummary('a3000000-0000-4000-8000-000000000001', { appointmentId: ID, status: 'draft' }),
    ];
    current = appointment(ID, {
      status: 'requested',
      urgency: 'soon',
      triageNote: 'Limping on the left hind leg since Sunday',
      reason: 'Limping',
    });
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleGetAppointment(() => HttpResponse.json(current)),
      handleGetAppointmentBrief(() => HttpResponse.json(brief(current))),
      handleGetAppointmentSynopsis(() => HttpResponse.json({ lines: ['Healthy adult dog'] })),
      handleGetPatient(() => HttpResponse.json(patient(PET_ID))),
      handleConfirmAppointment(action('confirm', 'confirmed')),
      handleCompleteAppointment(action('complete', 'completed')),
      handleMarkAppointmentNoShow(action('no-show', 'no_show')),
      handleCancelAppointment(action('cancel', 'cancelled')),
      handleStructureVisitNotes(() => {
        const draft: VisitData = {
          diagnosis: 'Soft tissue strain',
          medications: [{ name: 'Meloxicam', dosage: '0.5 ml daily', durationDays: 5 }],
          followUpAt: '2026-06-24',
        };
        return HttpResponse.json(draft);
      }),
      handleCreateRecord(async ({ request }) => {
        const body = (await request.json()) as Partial<PetRecord>;
        posted.push({ action: 'record', body });
        return HttpResponse.json({ ...brief(current).lastRecords[0]!, ...body }, { status: 201 });
      }),
      handleListInvoices(() => HttpResponse.json(invoicePage(invoices))),
      handleGetInvoice(({ params }) => HttpResponse.json(invoiceDetail(String(params['id'])))),
      handleGetPriceList(() => HttpResponse.json(priceList)),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the request with its triage note, brief and owner phone, and confirms it', async () => {
    const { user } = renderAs(vetUser);
    expect(await screen.findByTestId('appointment-pet-name')).toHaveTextContent('Rex');
    expect(screen.getByTestId('appointment-status')).toHaveTextContent('requested');
    expect(screen.getByTestId('appointment-urgency')).toHaveTextContent('soon');
    expect(screen.getByTestId('appointment-reason')).toHaveTextContent('Limping');
    expect(screen.getByTestId('brief-triage')).toHaveTextContent('Limping on the left hind leg');
    expect(await screen.findByTestId('brief-weight-delta')).toHaveTextContent('+0.6 kg');
    expect(screen.getByTestId('brief-vaccination')).toHaveTextContent('Overdue since');
    expect(screen.getByTestId('brief-record')).toHaveTextContent('Shy with strangers');
    expect(await screen.findByText('+381 60 123 4567')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-visit-notes')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-button'));
    await waitFor(() => expect(screen.getByTestId('appointment-status')).toHaveTextContent('confirmed'));
    expect(posted).toEqual([{ action: 'confirm', body: null }]);
  });

  it('cancels only with a reason and sends it to the owner', async () => {
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('cancel-button'));
    const dialog = await screen.findByTestId('cancel-dialog');
    expect(within(dialog).getByTestId('confirm-cancel-button')).toBeDisabled();
    await user.type(within(dialog).getByTestId('cancel-reason-input'), '  Vet is ill  ');
    await user.click(within(dialog).getByTestId('confirm-cancel-button'));
    await waitFor(() => expect(posted).toEqual([{ action: 'cancel', body: { reason: 'Vet is ill' } }]));
    await waitFor(() => expect(screen.getByTestId('appointment-status')).toHaveTextContent('cancelled'));
    expect(screen.queryByTestId('cancel-button')).not.toBeInTheDocument();
  });

  it('lets the assigned vet complete a confirmed visit and shows the server error on a failed no-show', async () => {
    current = { ...current, status: 'confirmed' };
    server.use(
      handleMarkAppointmentNoShow(() =>
        HttpResponse.json(
          { error: { code: 'TOO_EARLY', message: 'The visit has not started yet' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('no-show-button'));
    expect(await screen.findByTestId('appointment-error')).toHaveTextContent('The visit has not started yet');
    await user.click(screen.getByTestId('complete-button'));
    await waitFor(() => expect(screen.getByTestId('appointment-status')).toHaveTextContent('completed'));
    expect(screen.queryByTestId('appointment-error')).not.toBeInTheDocument();
    expect(await screen.findByTestId('tab-invoice')).toBeInTheDocument();
  });

  it('hides completing and visit notes from a vet who is not assigned', async () => {
    current = { ...current, status: 'confirmed' };
    renderAs(managerUser);
    await screen.findByTestId('no-show-button');
    expect(screen.queryByTestId('complete-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tab-visit-notes')).not.toBeInTheDocument();
  });

  it('refines quick notes with AI and saves them as a note record', async () => {
    current = { ...current, status: 'confirmed' };
    server.use(
      handleRefineNotes(async ({ request }) => {
        const body = await request.json();
        return HttpResponse.json({ refined: `Refined (${body.format}): ${body.notes}` });
      }),
    );
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('tab-visit-notes'));
    expect(screen.getByTestId('save-as-note-button')).toBeDisabled();
    await user.type(screen.getByTestId('visit-notes-input'), 'bar, eating ok');
    await user.click(screen.getByTestId('refine-with-ai-button'));
    expect(await screen.findByTestId('refined-note-input')).toHaveValue('Refined (prose): bar, eating ok');
    await user.click(screen.getByTestId('refine-accept'));
    expect(screen.getByTestId('visit-notes-input')).toHaveValue('Refined (prose): bar, eating ok');
    await user.click(screen.getByTestId('save-as-note-button'));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({
      body: { kind: 'note', data: { text: 'Refined (prose): bar, eating ok' } },
    });
    expect(screen.getByTestId('visit-notes-input')).toHaveValue('');
  });

  it('drafts visit notes from free text and saves them as a visit record', async () => {
    current = { ...current, status: 'confirmed' };
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('tab-visit-notes'));
    expect(screen.getByTestId('draft-from-notes-button')).toBeDisabled();
    await user.type(screen.getByTestId('visit-notes-input'), 'strain left hind, meloxicam 5 days');
    await user.click(screen.getByTestId('draft-from-notes-button'));
    expect(await screen.findByTestId('draft-diagnosis-input')).toHaveValue('Soft tissue strain');
    await user.click(screen.getByTestId('draft-add-medication-button'));
    expect(screen.getAllByTestId('draft-medication-row')).toHaveLength(2);
    expect(screen.getByTestId('save-visit-button')).toBeDisabled();
    await user.click(screen.getAllByTestId('draft-remove-medication-button')[1]!);
    await user.click(screen.getByTestId('save-visit-button'));
    expect(await screen.findByTestId('visit-saved')).toBeInTheDocument();
    expect(posted).toEqual([
      {
        action: 'record',
        body: {
          kind: 'visit',
          occurredAt: '2026-06-17T06:00:00.000Z',
          data: {
            diagnosis: 'Soft tissue strain',
            medications: [{ name: 'Meloxicam', dosage: '0.5 ml daily', durationDays: 5 }],
            followUpAt: '2026-06-24',
          },
        },
      },
    ]);
  });

  it('shows the invoice of a completed visit', async () => {
    current = { ...current, status: 'completed' };
    renderAs(vetUser, `${ROUTE}?tab=invoice`);
    const invoice = await screen.findByTestId('appointment-invoice');
    expect(await within(invoice).findByTestId('invoice-number')).toHaveTextContent('INV-2026-0001');
    expect(within(invoice).getAllByTestId('invoice-line')).toHaveLength(2);
  });

  it('says there is no invoice yet while billing has none for the visit', async () => {
    current = { ...current, status: 'no_show' };
    invoices = [];
    renderAs(vetUser, `${ROUTE}?tab=invoice`);
    expect(await screen.findByTestId('appointment-no-invoice')).toBeInTheDocument();
  });

  it('drafts home-care instructions from the visit, lets the vet edit them and sends them as a note', async () => {
    current = { ...current, status: 'completed' };
    server.use(
      handleDraftHomeCare(() =>
        HttpResponse.json({
          text: 'Home care after the visit on 17 June 2026:\n\nWhat we found\nA sore left ear.\n\nMedicines and how to give them\nSurolan: 3 drops twice daily for 7 days.',
        }),
      ),
    );
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('home-care-button'));
    const sheet = await screen.findByTestId('home-care-sheet');
    const input = await within(sheet).findByTestId('home-care-text-input');
    expect((input as HTMLTextAreaElement).value).toContain('Surolan: 3 drops twice daily');
    await user.type(input, '\n\nCall us any time.');
    await user.click(within(sheet).getByTestId('send-home-care-button'));
    expect(await screen.findByTestId('home-care-sent')).toHaveTextContent('sent to Mia Owner');
    const record = posted.find((p) => p.action === 'record')?.body as CreateRecordBody;
    expect(record.kind).toBe('note');
    const note = 'text' in record.data ? record.data.text : '';
    expect(note.startsWith('Home care after the visit on 17 June 2026:')).toBe(true);
    expect(note.endsWith('Call us any time.')).toBe(true);
    await waitFor(() => expect(screen.queryByTestId('home-care-sheet')).not.toBeInTheDocument());
  });

  it('lets the vet write the home-care note by hand when the draft fails, and hides the button before completion', async () => {
    current = { ...current, status: 'completed' };
    server.use(
      handleDraftHomeCare(() =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'The model is unavailable' } },
          { status: 502 },
        ),
      ),
    );
    const { user } = renderAs(vetUser);
    await user.click(await screen.findByTestId('home-care-button'));
    expect(await screen.findByTestId('home-care-draft-error')).toHaveTextContent('The model is unavailable');
    expect(screen.getByTestId('send-home-care-button')).toBeDisabled();
    await user.type(screen.getByTestId('home-care-text-input'), 'Rest and a quiet week.');
    await user.click(screen.getByTestId('send-home-care-button'));
    expect(await screen.findByTestId('home-care-sent')).toBeInTheDocument();
    expect((posted.at(-1)?.body as CreateRecordBody).data).toEqual({ text: 'Rest and a quiet week.' });
    cleanup();
    current = { ...current, status: 'confirmed' };
    renderAs(vetUser);
    await screen.findByTestId('appointment-pet-name');
    expect(screen.queryByTestId('home-care-button')).not.toBeInTheDocument();
  });

  it('shows the cancellation reason of a cancelled appointment', async () => {
    current = { ...current, status: 'cancelled', cancelReason: 'Owner travelling' };
    renderAs(vetUser);
    expect(await screen.findByTestId('appointment-cancel-reason')).toHaveTextContent('Owner travelling');
    expect(screen.queryByTestId('confirm-button')).not.toBeInTheDocument();
  });

  it('offers a retry when the appointment cannot be loaded', async () => {
    server.use(
      handleGetAppointment(() =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Missing' } }, { status: 404 }),
      ),
    );
    renderAs(vetUser);
    expect(await screen.findByText('This appointment could not be loaded.')).toBeInTheDocument();
  });
});
