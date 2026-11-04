import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Briefing, UpdateClinicBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import {
  adminClinics,
  demoClinic,
  forecast,
  northPaws,
  noShowStats,
  patients,
  recentAppointments,
  revenue,
  southTails,
  team,
} from '../../../../test-utils/admin-fixtures';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import { adminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { ClinicDetailPage } from './ClinicDetailPage';
import {
  handleDeactivateClinic,
  handleGetClinicBriefing,
  handleListAllClinics,
  handleListAppointments,
  handleListClinicTeam,
  handleListPatients,
  handleUpdateClinic,
} from '../../../../api/generated/portal/msw.gen';
import { handleGetRevenueSummary } from '../../../../api/generated/billing/msw.gen';
import {
  handleGetClinicForecast,
  handleGetClinicNoShowStats,
  handleGetClinicRetention,
} from '../../../../api/generated/insights/msw.gen';

const notFound = () =>
  HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'unknown clinic' } }, { status: 404 });
const failure = () => HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 });

function renderPage(query = '', clinicId = toShortId(northPaws.id)) {
  return renderRoute(<ClinicDetailPage />, {
    path: '/admin/clinics/:clinicId',
    route: `/admin/clinics/${clinicId}${query}`,
    userOptions: { delay: null },
  });
}

const retention = {
  clinicId: northPaws.id,
  activeClients: 3,
  lapsedClients: 1,
  lapsedRate: 0.25,
  lapsed: [
    {
      ownerUserId: '0e000000-0000-4000-8000-000000000001',
      petIds: [patients[0]!.pet.id],
      lastVisitAt: '2025-06-01T10:00:00.000Z',
      visits: 3,
    },
  ],
};

const briefing: Briefing = {
  clinicId: northPaws.id,
  clinicName: northPaws.name,
  generatedAt: '2026-10-28T09:00:00.000Z',
  headline: 'Drafts are piling up.',
  writtenBy: 'model',
  items: [
    { text: 'Seven visits still have draft invoices.', facts: ['drafts'], tone: 'bad' },
    { text: 'Revenue is up on last month.', facts: ['revenue_30d', 'unknown'], tone: 'good' },
  ],
  facts: [
    { id: 'drafts', label: 'Draft invoices', value: '7', tone: 'bad' },
    { id: 'revenue_30d', label: 'Invoiced', value: '€800.00', tone: 'good' },
  ],
};

describe('ClinicDetailPage', () => {
  let patches: UpdateClinicBody[] = [];
  let deactivated: string[] = [];
  let restoreCharts: () => void = () => undefined;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-28T10:00:00.000Z'));
    restoreCharts = stubChartWidth(640);
    patches = [];
    deactivated = [];
    setSession('tok', adminUser);
    server.use(
      handleListAllClinics(() => HttpResponse.json(adminClinics)),
      handleListAppointments(() => HttpResponse.json(recentAppointments)),
      handleGetRevenueSummary(() => HttpResponse.json(revenue)),
      handleGetClinicForecast(() => HttpResponse.json(forecast)),
      handleGetClinicNoShowStats(() => HttpResponse.json(noShowStats)),
      handleListClinicTeam(() => HttpResponse.json(team)),
      handleListPatients(() => HttpResponse.json(patients)),
      handleGetClinicRetention(() => HttpResponse.json(retention)),
      handleGetClinicBriefing(({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get('refresh') === 'true'
            ? { ...briefing, headline: 'Rewritten.' }
            : briefing,
        ),
      ),
      handleUpdateClinic(async ({ request }) => {
        const body = (await request.json()) as UpdateClinicBody;
        patches.push(body);
        return HttpResponse.json({ ...northPaws, ...body });
      }),
      handleDeactivateClinic(({ params }) => {
        deactivated.push(String(params['id']));
        return HttpResponse.json({ ...northPaws, isActive: false });
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
    restoreCharts();
    vi.useRealTimers();
  });

  it('shows the clinic header with its portal, address and today’s hours', async () => {
    renderPage();
    expect(await screen.findByTestId('clinic-name')).toHaveTextContent('North Paws');
    expect(screen.getByTestId('clinic-status')).toHaveTextContent('active');
    expect(screen.getByTestId('clinic-address')).toHaveTextContent('Bulevar 1, Novi Sad');
    expect(screen.getByTestId('clinic-today')).toHaveTextContent('08:00–17:00');
    expect(screen.getByTestId('clinic-portal-link')).toHaveAttribute('href', '/portal/north-paws');
    expect(screen.getByTestId('back-to-clinics-link')).toHaveAttribute('href', '/admin/clinics');
  });

  it('accepts the full uuid in the URL as well as the short id', async () => {
    renderPage('', northPaws.id);
    expect(await screen.findByTestId('clinic-name')).toHaveTextContent('North Paws');
  });

  it('leads a demo clinic back to the demo clinics tab', async () => {
    server.use(handleListAllClinics(() => HttpResponse.json([...adminClinics, demoClinic])));
    renderPage('', toShortId(demoClinic.id));
    expect(await screen.findByTestId('clinic-name')).toHaveTextContent('Willow Lane Vets');
    expect(screen.getByTestId('back-to-clinics-link')).toHaveAttribute('href', '/admin/clinics?view=demo');
    expect(screen.getByTestId('back-to-clinics-link')).toHaveTextContent('Demo clinics');
  });

  it('says so when no clinic has the id', async () => {
    renderPage('', 'nope');
    expect(await screen.findByText('No clinic with this id.')).toBeInTheDocument();
  });

  it('offers a retry when the clinics fail to load', async () => {
    server.use(handleListAllClinics(failure));
    renderPage();
    expect(await screen.findByText('The clinic could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId('retry-button')).toBeInTheDocument();
  });

  it('overview shows activity by status and vet, revenue, demand, weekly hours and no-shows', async () => {
    renderPage();
    const activity = await screen.findByTestId('recent-activity');
    await waitFor(() => expect(within(activity).getByText('3 appointments')).toBeInTheDocument());
    const byStatus = within(activity).getAllByTestId('activity-by-status-row');
    expect(byStatus.map((row) => row.textContent)).toEqual(['completed2', 'no show1']);
    const byVet = within(activity).getAllByTestId('activity-by-vet-row');
    expect(byVet.map((row) => row.textContent)).toEqual(['Dr Ann Vet2', 'Dr Mark Manager1']);

    const revenuePanel = screen.getByTestId('revenue-panel');
    expect(
      await within(revenuePanel).findByRole('img', { name: 'Issued and paid per month' }),
    ).toBeInTheDocument();
    expect(within(revenuePanel).getByText(/400\.00 outstanding/)).toBeInTheDocument();
    expect(within(revenuePanel).getByText('Issued')).toBeInTheDocument();
    expect(revenuePanel.querySelectorAll('rect.bar')).toHaveLength(6);

    expect(
      await within(screen.getByTestId('forecast-panel')).findByRole('img', {
        name: 'Appointments per day with forecast',
      }),
    ).toBeInTheDocument();

    const noShow = screen.getByTestId('no-show-panel');
    expect(await within(noShow).findByRole('img', { name: 'No-show rate by weekday' })).toBeInTheDocument();
    expect(within(noShow).getByText('12.5% overall')).toBeInTheDocument();

    const hours = screen.getByTestId('clinic-hours');
    expect(within(hours).getByTestId('hours-wed')).toHaveClass('today');
    expect(within(hours).getByTestId('hours-sun')).toHaveTextContent('SundayClosed');
  });

  it('overview opens with the weekly briefing and lists lapsed clients with their pets', async () => {
    const { user } = renderPage();
    const panel = await screen.findByTestId('briefing-panel');
    expect(await within(panel).findByTestId('briefing-headline')).toHaveTextContent('Drafts are piling up.');
    expect(
      within(panel)
        .getAllByTestId('briefing-item')
        .map((item) => item.dataset['tone']),
    ).toEqual(['bad', 'good']);
    await user.click(within(panel).getByTestId('briefing-refresh'));
    expect(await within(panel).findByText('Rewritten.')).toBeInTheDocument();
    const lapsed = await screen.findByTestId('retention-panel');
    expect(within(lapsed).getByText('1 of 4')).toBeInTheDocument();
    const rows = await within(lapsed).findAllByTestId('lapsed-client');
    expect(rows[0]).toHaveTextContent(patients[0]!.owner.displayName);
    expect(rows[0]).toHaveTextContent(patients[0]!.pet.name);
  });

  it('overview explains when there is no history yet', async () => {
    server.use(
      handleListAppointments(() => HttpResponse.json([])),
      handleGetRevenueSummary(() => HttpResponse.json({ ...revenue, totals: [], months: [] })),
      handleGetClinicForecast(notFound),
      handleGetClinicNoShowStats(() =>
        HttpResponse.json({ ...noShowStats, overall: { label: 'All', finished: 0, noShows: 0, rate: null } }),
      ),
    );
    renderPage();
    expect(await screen.findByTestId('activity-empty')).toHaveTextContent(
      'No appointments in the last 30 days.',
    );
    expect(await screen.findByText('No invoices in the last 12 months.')).toBeInTheDocument();
    expect(await screen.findByText('Not enough history for a forecast yet.')).toBeInTheDocument();
    expect(await screen.findByText('No finished appointments yet.')).toBeInTheDocument();
  });

  it('overview panels show their own error when a service fails', async () => {
    server.use(
      handleListAppointments(failure),
      handleGetRevenueSummary(failure),
      handleGetClinicForecast(failure),
      handleGetClinicNoShowStats(failure),
    );
    renderPage();
    expect(
      await screen.findByText('Activity could not be loaded.', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Revenue could not be loaded.')).toBeInTheDocument();
    expect(await screen.findByText('The forecast could not be loaded.')).toBeInTheDocument();
    expect(await screen.findByText('No-shows could not be loaded.')).toBeInTheDocument();
  });

  it('switches tabs through the URL', async () => {
    const { user } = renderPage();
    await screen.findByTestId('overview-tab');
    await user.click(screen.getByTestId('tab-team'));
    expect(screen.getByTestId('location')).toHaveTextContent('?tab=team');
    expect(await screen.findAllByTestId('staff-item')).toHaveLength(3);
    await user.click(screen.getByTestId('tab-patients'));
    expect(await screen.findAllByTestId('patient-item')).toHaveLength(3);
    await user.click(screen.getByTestId('tab-overview'));
    expect(screen.getByTestId('location')).not.toHaveTextContent('tab=');
    expect(screen.getByTestId('settings-tab')).toHaveAttribute('aria-hidden', 'true');
  });

  it('deactivates the clinic after confirmation', async () => {
    const { user } = renderPage();
    await screen.findByTestId('clinic-name');
    expect(screen.getByTestId('open-portal-button')).toHaveAttribute('href', '/portal/north-paws');
    await user.click(screen.getByTestId('clinic-actions-button'));
    await user.click(screen.getByTestId('deactivate-clinic-button'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Deactivate North Paws?');
    await user.click(within(dialog).getByTestId('confirm-button'));
    await waitFor(() => expect(deactivated).toEqual([northPaws.id]));
    await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument());
  });

  it('an inactive clinic has no deactivate action', async () => {
    renderPage('', toShortId(southTails.id));
    expect(await screen.findByTestId('clinic-status')).toHaveTextContent('inactive');
    expect(screen.queryByTestId('clinic-actions-button')).not.toBeInTheDocument();
  });

  it('settings save general details and hours together through the save bar', async () => {
    const { user } = renderPage('?tab=settings');
    const name = await screen.findByTestId('clinic-name-input');
    expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument();
    await user.clear(name);
    await user.type(name, ' North Paws Vet ');
    await user.clear(screen.getByTestId('clinic-slug-input'));
    await user.type(screen.getByTestId('clinic-slug-input'), 'North-Paws-Vet');
    await user.click(screen.getByTestId('hours-sun-open-switch').querySelector('input')!);
    expect(screen.getByTestId('hours-sun-from-input')).toBeInTheDocument();
    expect(await screen.findByTestId('save-bar')).toHaveTextContent('Unsaved changes');
    await user.click(screen.getByTestId('save-bar-save'));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches[0]).toEqual({
      name: 'North Paws Vet',
      slug: 'north-paws-vet',
      address: 'Bulevar 1, Novi Sad',
      timezone: 'Europe/Belgrade',
    });
    expect(patches[1]?.openingHours?.sun).toEqual({ open: '09:00', close: '17:00' });
    expect(patches[1]?.openingHours?.mon).toEqual({ open: '08:00', close: '17:00' });
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
  });

  it('settings validate the portal address before saving', async () => {
    const { user } = renderPage('?tab=settings');
    const slug = await screen.findByTestId('clinic-slug-input');
    await user.clear(slug);
    await user.type(slug, 'bad slug!');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Not in the expected format')).toBeInTheDocument();
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
    expect(patches).toEqual([]);
  });

  it('settings place server field errors on the field and other failures in an alert', async () => {
    server.use(
      handleUpdateClinic(async ({ request }) => {
        const body = (await request.json()) as UpdateClinicBody;
        if (body.openingHours)
          return HttpResponse.json(
            {
              error: {
                code: 'VALIDATION',
                message: 'Invalid hours',
                details: [{ path: 'openingHours.mon', message: 'Close must be after open' }],
              },
            },
            { status: 400 },
          );
        return HttpResponse.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'Slug taken',
              details: [{ path: 'slug', message: 'That portal address is taken' }],
            },
          },
          { status: 409 },
        );
      }),
    );
    const { user } = renderPage('?tab=settings');
    const slug = await screen.findByTestId('clinic-slug-input');
    await user.clear(slug);
    await user.type(slug, 'south-tails');
    await user.click(screen.getByTestId('hours-mon-open-switch').querySelector('input')!);
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('That portal address is taken')).toBeInTheDocument();
    expect(await screen.findByTestId('hours-settings-error')).toHaveTextContent('Close must be after open');
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
  });

  it('settings show a general alert when the server gives no field', async () => {
    server.use(handleUpdateClinic(failure));
    const { user } = renderPage('?tab=settings');
    const address = await screen.findByTestId('clinic-address-input');
    await user.type(address, ' 2');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByTestId('general-settings-error')).toHaveTextContent('boom');
  });

  it('discarding settings restores the saved values', async () => {
    const { user } = renderPage('?tab=settings');
    const name = await screen.findByTestId('clinic-name-input');
    await user.type(name, ' Two');
    await user.click(await screen.findByTestId('save-bar-discard'));
    await waitFor(() => expect(screen.getByTestId('clinic-name-input')).toHaveValue('North Paws'));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
  });
});
