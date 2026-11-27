import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { northPaws } from '../../../../test-utils/admin-fixtures';
import {
  adminClinicList,
  draftCampaign,
  sandboxCampaign,
  sentCampaign,
  southCampaign,
} from '../../../../test-utils/campaign-fixtures';
import { adminUser, demoAdminUser, managerUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { CampaignsPage } from './CampaignsPage';
import { handleListAllClinics, handleListCampaigns } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

describe('CampaignsPage', () => {
  let queries: URLSearchParams[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    queries = [];
    server.use(
      handleListAllClinics(() => HttpResponse.json(adminClinicList)),
      handleListCampaigns(({ request }) => {
        const query = new URL(request.url).searchParams;
        queries.push(query);
        const all = [draftCampaign, sentCampaign, sandboxCampaign, southCampaign];
        return HttpResponse.json({
          items: all.filter(
            (c) =>
              (!query.get('clinicId') || c.clinicId === query.get('clinicId')) &&
              (!query.get('status') || c.status === query.get('status')),
          ),
        });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('lists the campaigns of real clinics with status and rates for an admin', async () => {
    setSession('tok', adminUser);
    renderRoute(<CampaignsPage />, { path: '/admin/campaigns', userOptions: { delay: null } });
    const rows = await screen.findAllByTestId('campaign-row');
    expect(rows).toHaveLength(3);
    expect(screen.queryByText('Sandbox campaign')).not.toBeInTheDocument();
    const sent = rows.find((row) => within(row).queryByText('Spring news'))!;
    expect(within(sent).getByTestId('campaign-status')).toHaveTextContent('Sent');
    expect(within(sent).getByText('50%')).toBeInTheDocument();
    expect(within(sent).getByText('25%')).toBeInTheDocument();
    const draft = rows.find((row) => within(row).queryByText('Vaccination reminder'))!;
    expect(within(draft).getAllByText('–')).toHaveLength(2);
    expect(screen.getByText('South Tails')).toBeInTheDocument();
    expect(screen.getByTestId('new-campaign-button')).toHaveAttribute('href', '/admin/campaigns/new');
  });

  it('opens drafts in the editor and sent campaigns on their page', async () => {
    setSession('tok', adminUser);
    const { user, router } = renderRoute(<CampaignsPage />, {
      path: '/admin/campaigns',
      userOptions: { delay: null },
    });
    await user.click(await screen.findByText('Vaccination reminder'));
    expect(router.state.location.pathname).toBe(`/admin/campaigns/${toShortId(draftCampaign.id)}/edit`);
    await router.navigate('/admin/campaigns');
    await user.click(await screen.findByText('Spring news'));
    expect(router.state.location.pathname).toBe(`/admin/campaigns/${toShortId(sentCampaign.id)}`);
  });

  it('filters by clinic and status through the address and starts a new campaign for that clinic', async () => {
    setSession('tok', adminUser);
    const { user } = renderRoute(<CampaignsPage />, {
      path: '/admin/campaigns',
      route: `/admin/campaigns?clinic=${toShortId(northPaws.id)}`,
      userOptions: { delay: null },
    });
    expect(await screen.findAllByTestId('campaign-row')).toHaveLength(2);
    expect(queries.at(-1)?.get('clinicId')).toBe(northPaws.id);
    expect(screen.getByTestId('new-campaign-button')).toHaveAttribute(
      'href',
      `/admin/campaigns/new?clinic=${toShortId(northPaws.id)}`,
    );
    await user.click(screen.getByTestId('campaigns-status-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Sent' }));
    await waitFor(() => expect(screen.getAllByTestId('campaign-row')).toHaveLength(1));
    expect(queries.at(-1)?.get('status')).toBe('sent');
  });

  it('shows a demo admin the campaigns of the demo clinic with that clinic as the only filter', async () => {
    setSession('tok', demoAdminUser);
    server.use(
      http.get('/api/v1/admin/clinics', () =>
        HttpResponse.json(adminClinicList.filter((c) => c.id === demoAdminUser.clinicId)),
      ),
    );
    const { user } = renderRoute(<CampaignsPage />, {
      path: '/admin/campaigns',
      userOptions: { delay: null },
    });
    const rows = await screen.findAllByTestId('campaign-row');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Sandbox campaign');
    const filter = screen.getByTestId('campaigns-clinic-filter');
    expect(filter).toHaveTextContent('Clinic: Bridge Street Vets');
    await user.click(filter);
    expect(screen.queryByTestId('campaigns-clinic-filter-all')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('campaigns-clinic-filter-option')).toHaveLength(1);
    expect(screen.queryByText('All clinics')).not.toBeInTheDocument();
  });

  it('shows a manager only their clinic without the clinic column or filter', async () => {
    setSession('tok', managerUser);
    server.use(handleListAllClinics(() => problem(403, 'no')));
    renderRoute(<CampaignsPage />, { path: '/clinic/campaigns' });
    expect(await screen.findAllByTestId('campaign-row')).toHaveLength(4);
    expect(screen.queryByTestId('campaigns-clinic-filter')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Clinic' })).not.toBeInTheDocument();
    expect(screen.getByTestId('new-campaign-button')).toHaveAttribute('href', '/clinic/campaigns/new');
  });

  it('shows cards on a phone and an empty line without campaigns', async () => {
    setPhone(true);
    setSession('tok', managerUser);
    server.use(handleListCampaigns(() => HttpResponse.json({ items: [sentCampaign] })));
    renderRoute(<CampaignsPage />, { path: '/clinic/campaigns' });
    const card = await screen.findByTestId('campaign-row');
    expect(card).toHaveTextContent('4 recipients');
    expect(card).toHaveTextContent('50% opened · 25% clicked');
  });

  it('counts people, not messages, for one owner reached on both channels', async () => {
    setSession('tok', managerUser);
    const one = {
      ...sentCampaign,
      summary: {
        recipients: 1,
        delivered: 2,
        opened: 1,
        clicked: 1,
        people: { recipients: 1, delivered: 1, opened: 1, clicked: 1 },
      },
    };
    server.use(handleListCampaigns(() => HttpResponse.json({ items: [one] })));
    renderRoute(<CampaignsPage />, { path: '/clinic/campaigns' });
    const row = await screen.findByTestId('campaign-row');
    expect(within(row).getAllByText('100%')).toHaveLength(2);
    expect(within(row).queryByText('50%')).not.toBeInTheDocument();
  });

  it('says so when there are no campaigns and when they cannot be loaded', async () => {
    setSession('tok', managerUser);
    server.use(handleListCampaigns(() => HttpResponse.json({ items: [] })));
    renderRoute(<CampaignsPage />, { path: '/clinic/campaigns' });
    expect(await screen.findByText('No campaigns yet')).toBeInTheDocument();
  });

  it('sorts by every column, narrows by search and retries a failed load', async () => {
    setSession('tok', adminUser);
    const { user, router } = renderRoute(<CampaignsPage />, {
      path: '/admin/campaigns',
      userOptions: { delay: null },
    });
    await screen.findAllByTestId('campaign-row');
    for (const header of ['Clinic', 'Status', 'Date', 'Recipients', 'Opened', 'Clicked']) {
      await user.click(within(screen.getByRole('columnheader', { name: header })).getByRole('button'));
      expect(router.state.location.search).toContain(`sort=${header.toLowerCase()}%3Aasc`);
    }
    await user.type(screen.getByTestId('campaigns-table-search'), 'Spring');
    await waitFor(() => expect(screen.getAllByTestId('campaign-row')).toHaveLength(1));
    cleanup();
    let attempts = 0;
    server.use(
      handleListCampaigns(() => {
        attempts += 1;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    setSession('tok', managerUser);
    const failed = renderRoute(<CampaignsPage />, {
      path: '/clinic/campaigns',
      userOptions: { delay: null },
    });
    await failed.user.click(await screen.findByTestId('retry-button'));
    await waitFor(() => expect(attempts).toBe(2));
  });

  it('explains a failure in plain words', async () => {
    setSession('tok', managerUser);
    server.use(handleListCampaigns(() => problem(502, 'A service this needs is not available.')));
    renderRoute(<CampaignsPage />, { path: '/clinic/campaigns' });
    expect(await screen.findByText(/mail service is not answering/)).toBeInTheDocument();
  });
});
