import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { adminClinics, analyticsDashboard } from '../../../../test-utils/admin-fixtures';
import { adminClinicList } from '../../../../test-utils/campaign-fixtures';
import { adminUser, demoAdminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { OverviewPage } from './OverviewPage';
import {
  handleGetAnalyticsDashboard,
  handleGetClinicBriefing,
  handleListAllClinics,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

describe('admin OverviewPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => setSession('tok', adminUser));
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('shows the numbers of the last 30 days and a row of figures per active clinic', async () => {
    const first = adminClinics.find((clinic) => clinic.isActive)!;
    const second = { ...first, id: 'd2000000-0000-4000-8000-000000000002', name: 'Second' };
    const periods: (string | null)[] = [];
    server.use(
      handleListAllClinics(() => HttpResponse.json([...adminClinics, second])),
      handleGetAnalyticsDashboard(({ request }) => {
        periods.push(new URL(request.url).searchParams.get('period'));
        return HttpResponse.json(analyticsDashboard);
      }),
      handleGetClinicBriefing(({ params }) =>
        String(params['id']) === first.id
          ? HttpResponse.json({
              clinicId: params['id'],
              clinicName: 'x',
              generatedAt: '2026-10-28T09:00:00.000Z',
              headline: 'Quiet week.',
              writtenBy: 'rules',
              items: [],
              facts: [
                { id: 'drafts', label: 'Long label', value: '2', tone: 'watch' },
                {
                  id: 'revenue_30d',
                  label: 'Long label',
                  value: '€1,620.00 (+12% on the 30 days before)',
                  tone: 'good',
                },
              ],
            })
          : problem(500, 'x'),
      ),
    );
    renderRoute(<OverviewPage />);
    const rows = await screen.findAllByTestId('overview-clinic');
    expect(rows).toHaveLength(adminClinics.filter((clinic) => clinic.isActive).length + 1);
    expect(await within(rows[0]!).findByTestId('overview-drafts')).toHaveTextContent('Drafts2');
    expect(rows[0]).not.toHaveTextContent('€1,620.00');
    expect(rows[0]).not.toHaveTextContent('Quiet week.');
    expect(within(rows[0]!).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/admin\/clinics\//),
    );
    await waitFor(() =>
      expect(within(rows.at(-1)!).getByTestId('overview-drafts')).toHaveTextContent('Drafts–'),
    );
    expect(await screen.findAllByTestId(/^kpi-[a-z_]+$/)).toHaveLength(analyticsDashboard.kpis.length);
    expect(new Set(periods)).toEqual(new Set(['30d']));
    expect(within(rows[0]!).getByTestId('overview-period-no_show_rate')).toHaveTextContent(/^No-shows/);
    expect(within(rows[0]!).queryByText(/90 days/)).not.toBeInTheDocument();
  });

  it('shows a demo admin only the demo clinic, asked for by its id', async () => {
    setSession('tok', demoAdminUser);
    const sandbox = adminClinicList.filter((clinic) => clinic.id === demoAdminUser.clinicId);
    const asked: (string | null)[] = [];
    server.use(
      http.get('/api/v1/admin/clinics', () => HttpResponse.json(sandbox)),
      handleGetAnalyticsDashboard(({ request }) => {
        asked.push(new URL(request.url).searchParams.get('clinicId'));
        return HttpResponse.json(analyticsDashboard);
      }),
      http.get('/api/v1/admin/clinics/:id/briefing', ({ params }) =>
        HttpResponse.json({
          clinicId: params['id'],
          clinicName: 'Bridge Street Vets',
          generatedAt: '2026-10-28T09:00:00.000Z',
          headline: 'A busy week.',
          writtenBy: 'rules',
          items: [],
          facts: [],
        }),
      ),
    );
    renderRoute(<OverviewPage />);
    expect(await screen.findAllByTestId('overview-clinic')).toHaveLength(1);
    expect(screen.queryByTestId('overview-sandbox-note')).not.toBeInTheDocument();
    expect(screen.queryByText('No active clinics')).not.toBeInTheDocument();
    await waitFor(() => expect(asked).toEqual([demoAdminUser.clinicId]));
  });

  it('handles no clinics and a failed load', async () => {
    server.use(
      handleListAllClinics(() => HttpResponse.json([])),
      handleGetAnalyticsDashboard(() => HttpResponse.json(analyticsDashboard)),
    );
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('No active clinics')).toBeInTheDocument();
    cleanup();
    server.use(
      handleListAllClinics(() => problem(500, 'x')),
      handleGetAnalyticsDashboard(() => problem(500, 'x')),
    );
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('Clinics could not be loaded.')).toBeInTheDocument();
  });
});
