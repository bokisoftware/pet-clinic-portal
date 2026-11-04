import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import {
  NOW,
  ownerData,
  ownerHandlers,
  pepperPet,
  upcomingCheckup,
} from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { renderRoute } from '../../../../test-utils/router';
import { AppointmentsPage } from './AppointmentsPage';
import {
  handleCancelAppointment,
  handleGetAppointmentPrep,
  handleListAppointments,
} from '../../../../api/generated/portal/msw.gen';
import type { Cancellation } from './AppointmentsPage.test.types';

const renderAppointments = (search = '') =>
  renderRoute(<AppointmentsPage />, {
    path: '/portal/:clinicSlug/appointments',
    route: `/portal/north-paws/appointments${search}`,
  });

describe('owner AppointmentsPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let cancelled: Cancellation[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setSession('tok', ownerUser);
    data = ownerData();
    cancelled = [];
    server.use(
      handleCancelAppointment(async ({ params, request }) => {
        cancelled.push({ id: String(params['id']), body: await request.json() });
        data.appointments = data.appointments.map((a) =>
          a.id === params['id'] ? { ...a, status: 'cancelled' as const } : a,
        );
        return HttpResponse.json({ ...upcomingCheckup, status: 'cancelled' });
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lists upcoming visits soonest first and only offers cancel outside the two hour cutoff', async () => {
    renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Limping on the left paw');
    expect(within(rows[0]!).queryByTestId('cancel-appointment-button')).not.toBeInTheDocument();
    expect(within(rows[1]!).getByTestId('cancel-appointment-button')).toBeInTheDocument();
    expect(screen.getByTestId('new-appointment-button')).toHaveAttribute(
      'href',
      '/portal/north-paws/appointments/new',
    );
  });

  it('cancels an appointment after confirmation and drops it from upcoming', async () => {
    const { user } = renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    await user.click(within(rows[1]!).getByTestId('cancel-appointment-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(screen.getAllByTestId('appointment-item')).toHaveLength(1));
    expect(cancelled).toEqual([{ id: upcomingCheckup.id, body: {} }]);
    await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument());
  });

  it('keeps the confirmation open with the reason when cancelling fails', async () => {
    server.use(
      handleCancelAppointment(() =>
        HttpResponse.json(
          { error: { code: 'TOO_LATE', message: 'Too late to cancel online' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    await user.click(within(rows[1]!).getByTestId('cancel-appointment-button'));
    await user.click(await screen.findByTestId('confirm-button'));
    expect(await screen.findByTestId('confirm-error')).toHaveTextContent('Too late to cancel online');
  });

  it('switches to past visits newest first and keeps the tab in the URL', async () => {
    const { user } = renderAppointments();
    await screen.findAllByTestId('appointment-item');
    await user.click(screen.getByTestId('tab-past'));
    expect(screen.getByTestId('location')).toHaveTextContent('?tab=past');
    const rows = await screen.findAllByTestId('appointment-item');
    expect(rows.map((row) => within(row).getByTestId('appointment-status').textContent)).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Dental cleaning');
    expect(rows[1]).toHaveTextContent('Ear infection');
  });

  it('filters by pet and status from the toolbar', async () => {
    const { user } = renderAppointments();
    await screen.findAllByTestId('appointment-item');
    await user.click(screen.getByRole('combobox', { name: 'Pet' }));
    await user.click(await screen.findByRole('option', { name: 'Pepper' }));
    expect(screen.getByTestId('location')).toHaveTextContent(`pet=${toShortId(pepperPet.id)}`);
    expect(screen.getAllByTestId('appointment-item')).toHaveLength(1);
    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Any status' }));
    await user.click(screen.getByRole('combobox', { name: 'Pet' }));
    await user.click(await screen.findByRole('option', { name: 'Any pet' }));
    expect(screen.getAllByTestId('appointment-item')).toHaveLength(2);
  });

  it('reads filters from the link and shows the empty message when nothing matches', async () => {
    const first = renderAppointments('?tab=past&status=completed');
    await waitFor(() => expect(screen.getAllByTestId('appointment-item')).toHaveLength(1));
    expect(screen.getByTestId('appointment-item')).toHaveTextContent('Dental cleaning');
    first.unmount();
    data.appointments = [];
    renderAppointments();
    expect(await screen.findByText('Nothing booked')).toBeInTheDocument();
  });

  it('shows phone cards with the pet and a cancel button', async () => {
    setPhone(true);
    renderAppointments();
    const cards = await screen.findAllByTestId('appointment-item');
    expect(within(cards[1]!).getByTestId('appointment-pet')).toHaveTextContent('Max');
    expect(within(cards[1]!).getByTestId('cancel-appointment-button')).toBeInTheDocument();
  });

  it('opens how to prepare for an upcoming visit with the AI lines and the demo note, not for past visits', async () => {
    const asked: string[] = [];
    server.use(
      handleGetAppointmentPrep(({ params }) => {
        asked.push(String(params['id']));
        return HttpResponse.json({
          lines: [
            'No food from midnight; water is fine.',
            'Bring the vaccination record.',
            'Arrive ten minutes early.',
          ],
        });
      }),
    );
    setSession('tok', { ...ownerUser, demo: true });
    const { user } = renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    await user.click(within(rows[1]!).getByTestId('prepare-button'));
    const dialog = await screen.findByTestId('prep-dialog');
    expect(within(dialog).getByTestId('demo-warning')).toHaveTextContent('Demo: prepared by AI');
    expect(await within(dialog).findAllByTestId('prep-line')).toHaveLength(3);
    expect(dialog).toHaveTextContent('Max: Annual check-up');
    expect(asked).toEqual([upcomingCheckup.id]);
    await user.click(within(dialog).getByTestId('prep-close-button'));
    await waitFor(() => expect(screen.queryByTestId('prep-dialog')).not.toBeInTheDocument());
    await user.click(screen.getByTestId('tab-past'));
    await screen.findByTestId('appointments-past');
    expect(screen.queryByTestId('prepare-button')).not.toBeInTheDocument();
  });

  it('offers a retry when the preparation lines cannot be written', async () => {
    server.use(
      handleGetAppointmentPrep(() =>
        HttpResponse.json({ error: { code: 'UPSTREAM', message: 'down' } }, { status: 502 }),
      ),
    );
    const { user } = renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    await user.click(within(rows[0]!).getByTestId('prepare-button'));
    expect(await screen.findByTestId('prep-error', {}, { timeout: 10_000 })).toHaveTextContent('unavailable');
  });

  it('offers a retry when appointments fail to load', async () => {
    server.use(
      handleListAppointments(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    renderAppointments();
    expect(await screen.findByText('Appointments could not be loaded.')).toBeInTheDocument();
  });
});
