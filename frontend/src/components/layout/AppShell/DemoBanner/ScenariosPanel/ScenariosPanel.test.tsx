import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { markRoute, markScenarioStep } from '../../../../../lib/scenarios';
import { server } from '../../../../../test-utils/msw';
import { renderWithProviders } from '../../../../../test-utils/render';
import { renderRoute } from '../../../../../test-utils/router';
import { clearSession, setSession } from '../../../../../auth/store';
import { vetUser, demoAdminUser } from '../../../../../test-utils/fixtures';
import { ScenariosPanel } from './ScenariosPanel';
import { handleGetDemoScenarioProgress, handleGetDemoSession } from '../../../../../api/generated/msw.gen';

import { toShortId } from '../../../../../lib/ids';
describe('ScenariosPanel', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    clearSession();
    cleanup();
    server.resetHandlers();
  });

  it('ticks steps from the sandbox data and from pages the visitor opened', async () => {
    server.use(
      handleGetDemoScenarioProgress(() =>
        HttpResponse.json({ 'messages.owner': true, 'messages.vet': true, 'visit.booked': true }),
      ),
    );
    markRoute('/clinic/today');
    markScenarioStep('assistant.asked');
    renderWithProviders(<ScenariosPanel open onClose={() => undefined} />);
    const messages = await screen.findByTestId('scenario-messages');
    expect(await within(messages).findByText(/done/)).toBeInTheDocument();
    expect(screen.getByTestId('scenario-step-visit.booked')).toHaveAttribute('data-done', 'true');
    expect(screen.getByTestId('scenario-step-visit.paid')).toHaveAttribute('data-done', 'false');
    expect(screen.getByTestId('scenario-step-insights.noshow')).toHaveAttribute('data-done', 'true');
    expect(screen.getByTestId('scenario-step-assistant.asked')).toHaveAttribute('data-done', 'true');
    expect(screen.getByTestId('scenario-step-assistant.opened')).toHaveAttribute('data-done', 'false');
  });

  it('takes the visitor to the page of a step', async () => {
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      handleGetDemoSession(() =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 40,
          aiExhausted: false,
          tutorial: {},
        }),
      ),
    );
    server.use(handleGetDemoScenarioProgress(() => HttpResponse.json({})));
    let closed = false;
    const { user } = renderRoute(
      <ScenariosPanel
        open
        onClose={() => {
          closed = true;
        }}
      />,
      { route: '/clinic/today', path: '/clinic/today' },
    );
    await user.click(await screen.findByTestId('scenario-step-visit.invoiced'));
    expect(closed).toBe(true);
    expect(await screen.findByTestId('location')).toHaveTextContent('/clinic/billing');
  });

  it('switches to the admin for an admin step and opens the demo clinic', async () => {
    setSession('tok', { ...vetUser, clinicSlug: 'demo-01', demo: true });
    let switched: unknown = null;
    server.use(
      http.get('*/api/v1/demo/session', () =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 40,
          aiExhausted: false,
          tutorial: {},
        }),
      ),
      http.get('*/api/v1/demo/scenarios', () => HttpResponse.json({})),
      http.post('*/api/v1/demo/switch', async ({ request }) => {
        switched = await request.json();
        return HttpResponse.json({ accessToken: 'admin-tok', user: demoAdminUser });
      }),
    );
    const { user } = renderRoute(<ScenariosPanel open onClose={() => undefined} />, {
      route: '/clinic/today',
      path: '/clinic/today',
    });
    const step = await screen.findByTestId('scenario-step-admin.team');
    expect(step).toHaveTextContent('As the admin');
    await user.click(step);
    await waitFor(() => expect(switched).toEqual({ role: 'admin' }));
    expect(await screen.findByTestId('location')).toHaveTextContent(
      `/admin/clinics/${toShortId(demoAdminUser.clinicId ?? '')}`,
    );
  });
});
