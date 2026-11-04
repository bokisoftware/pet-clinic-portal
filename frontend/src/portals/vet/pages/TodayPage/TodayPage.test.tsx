import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoicePageResponse } from '../../../../api/generated/billing';
import type { AppointmentRisk } from '../../../../api/generated/insights';
import type { Appointment } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { clinic, managerUser, vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { appointment, invoicePage, invoiceSummary } from '../../../../test-utils/vet-fixtures';
import { TodayPage } from './TodayPage';
import {
  handleConfirmAppointment,
  handleGetClinic,
  handleListAppointments,
} from '../../../../api/generated/portal/msw.gen';
import { handleListInvoices } from '../../../../api/generated/billing/msw.gen';
import { handleListAppointmentRisks } from '../../../../api/generated/insights/msw.gen';

const todays = appointment('b0000000-0000-4000-8000-000000000001', {
  startsAt: '2026-06-17T09:00:00.000Z',
  endsAt: '2026-06-17T09:30:00.000Z',
});
const tomorrow = appointment('b0000000-0000-4000-8000-000000000002', {
  startsAt: '2026-06-18T09:00:00.000Z',
  endsAt: '2026-06-18T09:30:00.000Z',
  petName: 'Mittens',
  petSpecies: 'cat',
});
const request = appointment('b0000000-0000-4000-8000-000000000003', {
  startsAt: '2026-06-19T09:00:00.000Z',
  endsAt: '2026-06-19T09:30:00.000Z',
  status: 'requested',
  petName: 'Bella',
  vetDisplayName: managerUser.displayName,
  vetUserId: managerUser.id,
});
const pastRequest = appointment('b0000000-0000-4000-8000-000000000004', {
  startsAt: '2026-06-17T05:00:00.000Z',
  status: 'requested',
  petName: 'Late',
});

describe('TodayPage', () => {
  let mine: Appointment[];
  let requested: Appointment[];
  let drafts: InvoicePageResponse;
  let confirmed: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    mine = [todays, tomorrow];
    requested = [request, pastRequest];
    drafts = invoicePage([
      invoiceSummary('c0000000-0000-4000-8000-000000000001', { petName: 'Rex', totalCents: 5500 }),
      invoiceSummary('c0000000-0000-4000-8000-000000000002', { petName: 'Mittens', totalCents: 2000 }),
    ]);
    confirmed = [];
    setSession('tok', vetUser);
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListAppointments(({ request: req }) =>
        HttpResponse.json(new URL(req.url).searchParams.get('status') === 'requested' ? requested : mine),
      ),
      handleConfirmAppointment(({ params }) => {
        confirmed.push(String(params['id']));
        requested = requested.filter((a) => a.id !== params['id']);
        return HttpResponse.json({ ...request, status: 'confirmed' });
      }),
      handleListInvoices(() => HttpResponse.json(drafts)),
      handleListAppointmentRisks(({ request: req }) => {
        const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',');
        const risks: AppointmentRisk[] = ids.map((id) => ({
          appointmentId: id,
          probability: id === tomorrow.id ? 0.71 : 0.1,
          level: id === tomorrow.id ? 'high' : 'low',
          topFactors: [],
        }));
        return HttpResponse.json(risks);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("lists today's appointments, future requests with their vet, likely no-shows and draft invoices", async () => {
    renderRoute(<TodayPage />, { path: '/clinic/today' });
    const today = await screen.findByTestId('today-list');
    expect(within(today).getAllByTestId('today-item')).toHaveLength(1);
    expect(today).toHaveTextContent('Rex');
    expect(today).toHaveTextContent('Mia Owner · Annual check-up');
    const requests = await screen.findByTestId('requests-list');
    expect(within(requests).getAllByTestId('today-item')).toHaveLength(1);
    expect(requests).toHaveTextContent('Bella');
    expect(requests).toHaveTextContent(managerUser.displayName);
    const risks = await screen.findByTestId('risk-list');
    expect(risks).toHaveTextContent('Mittens');
    expect(risks).toHaveTextContent('71%');
    expect(risks).not.toHaveTextContent('Rex');
    expect(await screen.findByTestId('drafts-link')).toHaveTextContent('All 2 drafts');
    expect(screen.getByText('Wednesday, June 17', { exact: false })).toBeInTheDocument();
  });

  it('confirms a request in one click and drops it from the list', async () => {
    const { user } = renderRoute(<TodayPage />, { path: '/clinic/today' });
    await user.click(await screen.findByTestId('quick-confirm-button'));
    await waitFor(() => expect(confirmed).toEqual([request.id]));
    expect(await screen.findByText('No requests')).toBeInTheDocument();
  });

  it('shows empty states for a free day with nothing pending', async () => {
    mine = [];
    requested = [];
    drafts = invoicePage([]);
    renderRoute(<TodayPage />, { path: '/clinic/today' });
    expect(await screen.findByText('Nothing booked today')).toBeInTheDocument();
    expect(await screen.findByText('No requests')).toBeInTheDocument();
    expect(screen.getByText('None this week')).toBeInTheDocument();
    expect(await screen.findByText('All invoices issued')).toBeInTheDocument();
  });

  it('links a row to its appointment page', async () => {
    const { user, router } = renderRoute(<TodayPage />, { path: '/clinic/today' });
    const today = await screen.findByTestId('today-list');
    await user.click(within(today).getByRole('link'));
    expect(router.state.location.pathname).toMatch(/^\/clinic\/appointments\/[1-9A-Za-z]+$/);
  });

  it('offers a retry when the day fails to load', async () => {
    server.use(
      handleListAppointments(() =>
        HttpResponse.json({ error: { code: 'BOOM', message: 'down' } }, { status: 500 }),
      ),
    );
    renderRoute(<TodayPage />, { path: '/clinic/today' });
    expect(await screen.findByText('Your day could not be loaded.')).toBeInTheDocument();
  });
});
