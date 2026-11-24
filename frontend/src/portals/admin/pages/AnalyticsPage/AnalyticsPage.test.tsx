import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import {
  adminClinics,
  analyticsDashboard,
  analyticsInsights,
  answer,
  northPaws,
} from '../../../../test-utils/admin-fixtures';
import { adminClinicList } from '../../../../test-utils/campaign-fixtures';
import { adminUser, demoAdminUser } from '../../../../test-utils/fixtures';
import { clientTicks } from '../../../../lib/scenarios';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { AnalyticsPage } from './AnalyticsPage';
import {
  handleAskClinicData,
  handleGetAnalyticsDashboard,
  handleGetAnalyticsInsights,
  handleListAllClinics,
} from '../../../../api/generated/msw.gen';
import type { AskBody, Reply } from './AnalyticsPage.test.types';
import { problem } from '../../../../test-utils/problems';

function renderPage(route = '/admin/analytics') {
  return renderRoute(<AnalyticsPage />, { path: '/admin/analytics', route });
}

describe('AnalyticsPage', () => {
  let asked: AskBody[] = [];
  let dashboardQueries: string[] = [];
  let insightQueries: string[] = [];
  let restoreCharts: () => void;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    asked = [];
    dashboardQueries = [];
    insightQueries = [];
    restoreCharts = stubChartWidth(640);
    setSession('tok', adminUser);
    server.use(
      handleListAllClinics(() => HttpResponse.json(adminClinics)),
      handleGetAnalyticsDashboard(({ request }) => {
        dashboardQueries.push(new URL(request.url).search);
        return HttpResponse.json(analyticsDashboard);
      }),
      handleGetAnalyticsInsights(({ request }) => {
        insightQueries.push(new URL(request.url).search);
        return HttpResponse.json(analyticsInsights);
      }),
      handleAskClinicData(async ({ request }) => {
        asked.push((await request.json()) as AskBody);
        return HttpResponse.json(answer);
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
    restoreCharts();
    setPhone(false);
  });

  it('asks a typed question across all clinics and shows the answer with its lookups', async () => {
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    expect(screen.getByTestId('analytics-ask-button')).toBeDisabled();
    await user.type(input, '  How many completed?  ');
    await user.click(screen.getByTestId('analytics-ask-button'));
    const entry = await screen.findByTestId('analytics-entry');
    expect(await within(entry).findByTestId('analytics-answer')).toHaveTextContent(answer.answer);
    expect(within(entry).getByTestId('analytics-question')).toHaveTextContent('How many completed?');
    expect(entry).toHaveTextContent('All clinics');
    expect(asked).toEqual([{ question: 'How many completed?' }]);
    expect(input).toHaveValue('');

    const toggle = within(entry).getByTestId('analytics-trace-toggle');
    expect(toggle).toHaveTextContent('2 lookups');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const calls = within(entry).getAllByTestId('analytics-tool-call');
    expect(calls[0]).toHaveTextContent('Count appointments');
    expect(calls[0]).toHaveTextContent('clinic id: North Paws');
    expect(calls[0]).toHaveTextContent('status: completed');
    expect(calls[0]).toHaveTextContent('count: 42');
    expect(calls[1]).toHaveTextContent('no filters');
    expect(calls[1]).toHaveTextContent('rate: 12.5%');
  });

  it('scopes questions to the clinic chosen in the filter', async () => {
    const { user } = renderPage(`/admin/analytics?clinic=${toShortId(northPaws.id)}`);
    await waitFor(() =>
      expect(screen.getByTestId('analytics-clinic-filter')).toHaveTextContent('Clinic: North Paws'),
    );
    await user.click(screen.getAllByTestId('analytics-suggestion')[0]!);
    const entry = await screen.findByTestId('analytics-entry');
    expect(entry).toHaveTextContent('North Paws');
    await within(entry).findByTestId('analytics-answer');
    expect(asked).toEqual([
      { question: 'How many appointments were completed this month?', clinicId: northPaws.id },
    ]);
  });

  it('keeps a demo admin on the demo clinic and ticks the question off', async () => {
    setSession('tok', demoAdminUser);
    const sandbox = adminClinicList.filter((clinic) => clinic.id === demoAdminUser.clinicId);
    server.use(http.get('/api/v1/admin/clinics', () => HttpResponse.json(sandbox)));
    const { user } = renderPage();
    const filter = screen.getByTestId('analytics-clinic-filter');
    await waitFor(() => expect(filter).toHaveTextContent('Clinic: Riverside Vets'));
    await waitFor(() => expect(dashboardQueries.at(-1)).toContain(`clinicId=${demoAdminUser.clinicId}`));
    await user.type(screen.getByTestId('analytics-question-input'), 'How many completed?');
    await user.click(screen.getByTestId('analytics-ask-button'));
    const entry = await screen.findByTestId('analytics-entry');
    await within(entry).findByTestId('analytics-answer');
    expect(entry).toHaveTextContent('Riverside Vets');
    expect(entry).not.toHaveTextContent('All clinics');
    expect(asked).toEqual([{ question: 'How many completed?', clinicId: demoAdminUser.clinicId }]);
    expect(clientTicks()['admin.asked']).toBe(true);
    await user.click(filter);
    expect(screen.queryByTestId('analytics-clinic-filter-all')).not.toBeInTheDocument();
    cleanup();
  });

  it('sends with Enter but not with Shift+Enter', async () => {
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'First line{Shift>}{Enter}{/Shift}');
    expect(asked).toEqual([]);
    await user.type(input, 'second{Enter}');
    await screen.findByTestId('analytics-answer');
    expect(asked).toEqual([{ question: 'First line\nsecond' }]);
  });

  it('puts newer answers on top and shows a single lookup in the singular', async () => {
    server.use(
      handleAskClinicData(async ({ request }) => {
        const body = (await request.json()) as AskBody;
        return HttpResponse.json({
          answer: `Answer to ${body.question}`,
          toolCalls: body.question === 'B' ? [answer.toolCalls[0]!] : [],
        });
      }),
    );
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'A{Enter}');
    await screen.findByText('Answer to A');
    await user.type(input, 'B{Enter}');
    await screen.findByText('Answer to B');
    const entries = screen.getAllByTestId('analytics-entry');
    expect(entries[0]).toHaveTextContent('Answer to B');
    expect(within(entries[0]!).getByTestId('analytics-trace-toggle')).toHaveTextContent('1 lookup');
    expect(within(entries[1]!).queryByTestId('analytics-trace-toggle')).not.toBeInTheDocument();
  });

  it('drops the pending entry and shows the error when the question fails', async () => {
    server.use(handleAskClinicData(() => problem(503, 'The analytics model is offline')));
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'Anything?{Enter}');
    expect(await screen.findByTestId('analytics-error')).toHaveTextContent('The analytics model is offline');
    expect(screen.queryByTestId('analytics-entry')).not.toBeInTheDocument();
    expect(input).toHaveValue('Anything?');
    await user.click(within(screen.getByTestId('analytics-error')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('analytics-error')).not.toBeInTheDocument();
  });

  it('shows the KPI tiles with their change against the period before', async () => {
    renderPage();
    expect(screen.getByTestId('analytics-dashboard-loading')).toBeInTheDocument();
    const tiles = await screen.findByTestId('analytics-kpis');
    expect(within(tiles).getByTestId('kpi-appointments-value')).toHaveTextContent('412');
    expect(within(tiles).getByTestId('kpi-appointments-change')).toHaveTextContent('+8%');
    expect(within(tiles).getByTestId('kpi-appointments-change')).toHaveTextContent('vs 380');
    expect(within(tiles).getByTestId('kpi-completion_rate-value')).toHaveTextContent('81.2%');
    expect(within(tiles).getByTestId('kpi-no_show_rate-change')).toHaveTextContent('+1.6 pts');
    expect(within(tiles).getByTestId('kpi-no_show_rate-change').querySelector('.delta')).toHaveClass('bad');
    expect(within(tiles).getByTestId('kpi-new_patients-change')).toHaveTextContent('−25%');
    expect(within(tiles).getByTestId('kpi-new_patients-change').querySelector('.delta')).toHaveClass('bad');
    expect(within(tiles).getByTestId('kpi-active_owners-change')).toHaveTextContent(
      'No comparison with the 30 days before',
    );
    expect(within(tiles).getByTestId('kpi-revenue-value')).toHaveTextContent('€12.3K');
    expect(within(tiles).getByTestId('kpi-ai_requests')).toHaveTextContent('All clinics');
    expect(dashboardQueries).toEqual(['?period=30d']);
  });

  it('draws every chart and switches a chart to its table', async () => {
    const { user } = renderPage();
    const weeks = await screen.findByTestId('appointments-by-week-chart');
    expect(weeks.querySelectorAll('.bar.primary')).toHaveLength(3);
    expect(weeks.querySelectorAll('.bar.accent')).toHaveLength(3);
    expect(weeks).toHaveTextContent('No-show');
    expect(screen.getByTestId('no-show-trend-chart').querySelectorAll('.line')).toHaveLength(2);
    expect(screen.getByTestId('no-show-trend-chart').querySelectorAll('.dot')).toHaveLength(3);
    expect(screen.getByTestId('new-patients-chart').querySelectorAll('.bar')).toHaveLength(3);
    const reasons = screen.getAllByTestId('visit-reasons-row');
    expect(reasons.map((row) => row.textContent)).toEqual([
      'Annual check-up140 · 41.2%',
      'Vaccination100 · 29.4%',
      'Other reasons100 · 29.4%',
    ]);
    expect(screen.getAllByTestId('species-mix-row')[0]).toHaveTextContent('Dogs');
    const heatmap = screen.getByTestId('busiest-times-heatmap');
    expect(heatmap.querySelectorAll('.cell')).toHaveLength(7 * 6);
    expect(heatmap.querySelector('.cell[data-count="52"]')).not.toBeNull();
    expect(screen.getByTestId('chart-busiest_times')).toHaveTextContent('busiest at 10:00');

    await user.click(screen.getByTestId('chart-appointments_by_week-table-toggle'));
    const table = screen.getByTestId('chart-appointments_by_week-table');
    expect(within(table).getAllByRole('row')).toHaveLength(5);
    expect(screen.queryByTestId('appointments-by-week-chart')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('chart-appointments_by_week-table-toggle'));
    expect(screen.getByTestId('appointments-by-week-chart')).toBeInTheDocument();
  });

  it('shows one-line empty states for charts without data', async () => {
    server.use(
      handleGetAnalyticsDashboard(() =>
        HttpResponse.json({
          ...analyticsDashboard,
          appointmentsByWeek: analyticsDashboard.appointmentsByWeek.map((w) => ({
            ...w,
            completed: 0,
            cancelled: 0,
            noShow: 0,
          })),
          noShowTrend: analyticsDashboard.noShowTrend.map((p) => ({ ...p, rate: null })),
          newPatients: { unit: 'month', buckets: [] },
          visitReasons: { total: 0, other: 0, items: [] },
          speciesMix: { total: 0, items: [] },
          busiestTimes: { cells: [], byWeekday: [], byHour: [] },
        }),
      ),
    );
    renderPage();
    expect(await screen.findByTestId('chart-appointments_by_week-empty')).toHaveTextContent(
      'No appointments in this period.',
    );
    expect(screen.getByTestId('chart-no_show_trend-empty')).toBeInTheDocument();
    expect(screen.getByTestId('chart-new_patients_trend-empty')).toHaveTextContent('No full month');
    expect(screen.getByTestId('chart-visit_reasons-empty')).toBeInTheDocument();
    expect(screen.getByTestId('chart-species_mix-empty')).toBeInTheDocument();
    expect(screen.getByTestId('chart-busiest_times-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('chart-busiest_times-table-toggle')).not.toBeInTheDocument();
  });

  it('refetches the dashboard and the analysis when the period or clinic changes', async () => {
    const { user } = renderPage();
    await screen.findByTestId('analytics-kpis');
    await user.click(screen.getByTestId('analytics-period-90d'));
    await waitFor(() => expect(dashboardQueries).toContain('?period=90d'));
    await waitFor(() => expect(insightQueries).toContain('?period=90d'));
    await user.click(screen.getByTestId('analytics-clinic-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'North Paws' }));
    const scoped = `?clinicId=${northPaws.id}&period=90d`;
    await waitFor(() => expect(dashboardQueries).toContain(scoped));
    await waitFor(() => expect(insightQueries).toContain(scoped));
    await user.click(screen.getByTestId('analytics-period-30d'));
    await waitFor(() => expect(dashboardQueries).toContain(`?clinicId=${northPaws.id}&period=30d`));
  });

  it('shows the dashboard error with a retry', async () => {
    let fail = true;
    server.use(
      handleGetAnalyticsDashboard(() =>
        fail ? problem(500, 'boom') : HttpResponse.json(analyticsDashboard),
      ),
    );
    const { user } = renderPage();
    expect(await screen.findByText('The dashboard could not be loaded.')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getAllByTestId('retry-button')[0]!);
    expect(await screen.findByTestId('analytics-kpis')).toBeInTheDocument();
  });

  it('lists the AI findings, highlights the figure a finding rests on and asks a follow-up', async () => {
    const { user } = renderPage();
    expect(screen.getByTestId('analytics-insights-loading')).toBeInTheDocument();
    const findings = await screen.findAllByTestId('analytics-finding');
    expect(findings.map((f) => f.getAttribute('data-figure'))).toEqual([
      'no_show_rate',
      'busiest_times',
      'appointments',
    ]);
    expect(findings[0]).toHaveTextContent('No-shows rose');
    await screen.findByTestId('analytics-kpis');
    await user.click(findings[0]!);
    expect(screen.getByTestId('kpi-no_show_rate')).toHaveClass('highlighted');
    await user.click(findings[1]!);
    expect(screen.getByTestId('chart-busiest_times')).toHaveClass('highlighted');
    expect(screen.getByTestId('kpi-no_show_rate')).not.toHaveClass('highlighted');

    await user.click(screen.getByTestId('analytics-follow-up'));
    const entry = await screen.findByTestId('analytics-entry');
    expect(within(entry).getByTestId('analytics-question')).toHaveTextContent(
      'Which vet had the most no-shows in the last 30 days?',
    );
    expect(asked).toEqual([{ question: 'Which vet had the most no-shows in the last 30 days?' }]);
  });

  it('regenerates the analysis on request and says when it came from the rules', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('analytics-finding');
    server.use(
      handleGetAnalyticsInsights(({ request }) => {
        insightQueries.push(new URL(request.url).search);
        return HttpResponse.json({
          ...analyticsInsights,
          writtenBy: 'rules',
          findings: [analyticsInsights.findings[2]!],
        });
      }),
    );
    await user.click(screen.getByTestId('analytics-insights-regenerate'));
    await waitFor(() => expect(screen.getAllByTestId('analytics-finding')).toHaveLength(1));
    expect(insightQueries).toContain('?period=30d&refresh=true');
    expect(screen.getByTestId('analytics-insights-rules')).toBeInTheDocument();
  });

  it('keeps the earlier analysis when regenerating fails, and shows an error with retry when none loads', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('analytics-finding');
    server.use(handleGetAnalyticsInsights(() => problem(502, 'down')));
    await user.click(screen.getByTestId('analytics-insights-regenerate'));
    expect(await screen.findByTestId('analytics-insights-regenerate-error')).toBeInTheDocument();
    expect(screen.getAllByTestId('analytics-finding')).toHaveLength(3);
  });

  it('shows an error with retry and an empty line for the analysis', async () => {
    let reply: Reply = 'fail';
    server.use(
      handleGetAnalyticsInsights(() =>
        reply === 'fail'
          ? problem(502, 'down')
          : HttpResponse.json({ ...analyticsInsights, findings: [], followUps: [] }),
      ),
    );
    const { user } = renderPage();
    const card = screen.getByTestId('analytics-insights');
    expect(await within(card).findByText('The analysis could not be written.')).toBeInTheDocument();
    reply = 'empty';
    await user.click(within(card).getByTestId('retry-button'));
    expect(await within(card).findByTestId('analytics-insights-empty')).toBeInTheDocument();
  });

  it('lays the tiles out two to a row on a phone', async () => {
    setPhone(true);
    renderPage();
    await screen.findByTestId('analytics-kpis');
    expect(screen.getByTestId('analytics-dashboard')).toHaveClass('phone');
  });
});
