import { cleanup, screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { adminClinics } from '../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { OverviewPage } from './OverviewPage';
import { handleGetClinicBriefing, handleListAllClinics } from '../../../../api/generated/portal/msw.gen';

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
          : HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 }),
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

  it('handles no clinics and a failed load', async () => {
    server.use(handleListAllClinics(() => HttpResponse.json([])));
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('No active clinics')).toBeInTheDocument();
    cleanup();
    server.use(
      handleListAllClinics(() => HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 })),
    );
    renderRoute(<OverviewPage />);
    expect(await screen.findByText('Clinics could not be loaded.')).toBeInTheDocument();
  });
});
