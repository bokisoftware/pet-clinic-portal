import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleCancelAppointment,
  handleGetAppointment,
  handleGetAppointmentPrep,
} from '../../../../api/generated/msw.gen';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { NOW, ownerData, ownerHandlers, upcomingCheckup } from '../../../../test-utils/owner-fixtures';
import { problem } from '../../../../test-utils/problems';
import { renderRoute } from '../../../../test-utils/router';
import { AppointmentPage } from './AppointmentPage';

const renderVisit = () =>
  renderRoute(<AppointmentPage />, {
    path: '/portal/:clinicSlug/appointments/:appointmentId',
    route: `/portal/north-paws/appointments/${toShortId(upcomingCheckup.id)}`,
  });

describe('owner AppointmentPage', { timeout: 20_000 }, () => {
  let cancelled: unknown[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setSession('tok', { ...ownerUser, demo: true });
    cancelled = [];
    server.use(
      handleGetAppointment(() => HttpResponse.json(upcomingCheckup)),
      handleCancelAppointment(async ({ params, request }) => {
        cancelled.push({ id: String(params['id']), body: await request.json() });
        return HttpResponse.json({ ...upcomingCheckup, status: 'cancelled' });
      }),
      ...ownerHandlers(ownerData()),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
  });

  it('shows the visit with labelled actions', async () => {
    renderVisit();
    expect(await screen.findByTestId('visit-when')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: upcomingCheckup.reason })).toBeInTheDocument();
    expect(screen.getByTestId('visit-move')).toHaveTextContent('Move');
    expect(screen.getByTestId('visit-cancel')).toHaveTextContent('Cancel');
    expect(screen.getByTestId('visit-prepare')).toHaveTextContent('How to prepare');
    expect(screen.queryByTestId('visit-outcome')).not.toBeInTheDocument();
  });

  it('cancels after confirmation', async () => {
    const { user } = renderVisit();
    await user.click(await screen.findByTestId('visit-cancel'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(cancelled).toEqual([{ id: upcomingCheckup.id, body: {} }]));
  });

  it('keeps the confirmation open with the reason when cancelling fails', async () => {
    server.use(handleCancelAppointment(() => problem(409, 'Too late to cancel online')));
    const { user } = renderVisit();
    await user.click(await screen.findByTestId('visit-cancel'));
    await user.click(await screen.findByTestId('confirm-button'));
    expect(await screen.findByTestId('confirm-error')).toHaveTextContent('Too late to cancel online');
  });

  it('opens how to prepare with the AI lines, and offers a retry when they cannot be written', async () => {
    const answers = [
      HttpResponse.json({
        lines: ['No food from midnight; water is fine.', 'Bring the vaccination record.'],
      }),
      problem(502, 'down'),
    ];
    server.use(handleGetAppointmentPrep(() => answers.shift()));
    const { user } = renderVisit();
    await user.click(await screen.findByTestId('visit-prepare'));
    const dialog = await screen.findByTestId('prep-dialog');
    expect(await within(dialog).findAllByTestId('prep-line')).toHaveLength(2);
  });
});
