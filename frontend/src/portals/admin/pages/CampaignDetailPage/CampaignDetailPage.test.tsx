import { cleanup, screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import { draftCampaign, sentCampaign, stats } from '../../../../test-utils/campaign-fixtures';
import { adminUser, managerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { CampaignDetailPage } from './CampaignDetailPage';
import { handleGetCampaign, handleGetCampaignStats } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

function renderDetail(id: string, path = '/clinic/campaigns/:campaignId') {
  return renderRoute(<CampaignDetailPage />, {
    path,
    route: path.replace(':campaignId', toShortId(id)),
    userOptions: { delay: null },
  });
}

describe('CampaignDetailPage', () => {
  let restore: () => void;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    restore = stubChartWidth();
    setSession('tok', managerUser);
    server.use(
      handleGetCampaign(({ params }) =>
        HttpResponse.json(params['id'] === draftCampaign.id ? draftCampaign : sentCampaign),
      ),
      handleGetCampaignStats(() => HttpResponse.json(stats)),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    restore();
  });

  it('shows the funnel, the rates, the clicks per link and the timeline of a sent campaign', async () => {
    const { user } = renderDetail(sentCampaign.id);
    expect(await screen.findByRole('heading', { name: 'Spring news' })).toBeInTheDocument();
    expect(screen.getByTestId('campaign-status')).toHaveTextContent('Sent');
    expect(screen.queryByTestId('edit-campaign-button')).not.toBeInTheDocument();
    const funnel = await screen.findByTestId('campaign-funnel');
    const rows = within(funnel).getAllByTestId('campaign-funnel-row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Recipients4 · 100%',
      'Delivered4 · 100%',
      'Opened or read2 · 50%',
      'Clicked1 · 25%',
    ]);
    expect(screen.getByText('1 email failed · 1 unsubscribed')).toBeInTheDocument();
    const rates = within(screen.getByTestId('campaign-rates')).getAllByTestId('campaign-rates-row');
    expect(rates[0]).toHaveTextContent('Email opened2 · 50%');
    expect(rates[3]).toHaveTextContent('Notification clicked1 · 25%');
    expect(
      within(screen.getByTestId('campaign-links')).getAllByTestId('campaign-links-row')[0],
    ).toHaveTextContent('/portal/north-paws/appointments/new3 · 75%');
    expect(screen.queryByText(/localhost/)).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Opens, reads and clicks over time' })).toBeInTheDocument();
    await user.click(screen.getByTestId('chart-campaign-links-table-toggle'));
    const table = screen.getByTestId('chart-campaign-links-table');
    expect(within(table).getByText('People')).toBeInTheDocument();
    expect(within(table).getByText('https://example.com/news')).toBeInTheDocument();
    expect(within(table).getByText('/portal/north-paws/appointments/new')).toBeInTheDocument();
  });

  it('offers to edit a draft and says the numbers come after sending', async () => {
    setSession('tok', adminUser);
    server.use(
      handleGetCampaignStats(() =>
        HttpResponse.json({
          ...stats,
          email: { sent: 0, failed: 0, opened: 0, clicked: 0, unsubscribed: 0 },
          inApp: { sent: 0, read: 0, clicked: 0 },
          links: [],
          timeline: [],
        }),
      ),
    );
    renderDetail(draftCampaign.id, '/admin/campaigns/:campaignId');
    expect(await screen.findByTestId('edit-campaign-button')).toHaveAttribute(
      'href',
      `/admin/campaigns/${toShortId(draftCampaign.id)}/edit`,
    );
    expect(screen.getByText(/North Paws · Last changed/)).toBeInTheDocument();
    expect(await screen.findByTestId('chart-campaign-funnel-empty')).toHaveTextContent(
      'Numbers appear once the campaign is sent.',
    );
    expect(screen.getByTestId('chart-campaign-timeline-empty')).toBeInTheDocument();
  });

  it('says why the campaign or its numbers could not be loaded', async () => {
    server.use(handleGetCampaignStats(() => problem(502, 'Upstream')));
    renderDetail(sentCampaign.id);
    expect(await screen.findByText(/mail service is not answering/)).toBeInTheDocument();
    cleanup();
    server.use(handleGetCampaign(() => problem(404, 'Not found')));
    renderDetail(sentCampaign.id);
    expect(
      await screen.findByText(/This campaign doesn't exist or isn't in your clinic/),
    ).toBeInTheDocument();
  });
});
