import { cleanup, screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { adminClinics } from '../../../../test-utils/admin-fixtures';
import { adminClinicList } from '../../../../test-utils/campaign-fixtures';
import { adminUser, demoAdminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { OverviewPage } from './OverviewPage';
import { handleGetClinicBriefing, handleListAllClinics } from '../../../../api/generated/msw.gen';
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

  it('shows a briefing card per active clinic linking to the clinic', async () => {
    const first = adminClinics.find((clinic) => clinic.isActive)!;
    const second = { ...first, id: 'd2000000-0000-4000-8000-000000000002', name: 'Second' };
    server.use(
      handleListAllClinics(() => HttpResponse.json([...adminClinics, second])),
      handleGetClinicBriefing(({ params }) =>
        String(params['id']) === first.id
          ? HttpResponse.json({
              clinicId: params['id'],
              clinicName: 'x',
              generatedAt: '2026-10-28T09:00:00.000Z',
              headline: 'Quiet week.',
              writtenBy: 'rules',
              items: [],
              facts: [{ id: 'drafts', label: 'Draft invoices', value: '2', tone: 'watch' }],
            })
          : problem(500, 'x'),
      ),
    );
    renderRoute(<OverviewPage />);
    const cards = await screen.findAllByTestId('clinic-briefing-card');
    expect(cards).toHaveLength(adminClinics.filter((clinic) => clinic.isActive).length + 1);
    expect(await within(cards[0]!).findByText('Quiet week.')).toBeInTheDocument();
    expect(within(cards[0]!).getByText('Draft invoices')).toBeInTheDocument();
    expect(within(cards[0]!).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/admin\/clinics\//),
    );
    expect(await within(cards.at(-1)!).findByText('No briefing right now.')).toBeInTheDocument();
  });

  it('shows a demo admin the briefing of the demo clinic without the sandbox note', async () => {
    setSession('tok', demoAdminUser);
    const sandbox = adminClinicList.filter((clinic) => clinic.id === demoAdminUser.clinicId);
    server.use(
      http.get('/api/v1/admin/clinics', () => HttpResponse.json(sandbox)),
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
    const cards = await screen.findAllByTestId('clinic-briefing-card');
    expect(cards).toHaveLength(1);
    expect(await within(cards[0]!).findByText('A busy week.')).toBeInTheDocument();
    expect(screen.queryByTestId('overview-sandbox-note')).not.toBeInTheDocument();
    expect(screen.queryByText('No active clinics')).not.toBeInTheDocument();
  });

  it('handles no clinics and a failed load', async () => {
    server.use(handleListAllClinics(() => HttpResponse.json([])));
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('No active clinics')).toBeInTheDocument();
    cleanup();
    server.use(handleListAllClinics(() => problem(500, 'x')));
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('Clinics could not be loaded.')).toBeInTheDocument();
  });
});
