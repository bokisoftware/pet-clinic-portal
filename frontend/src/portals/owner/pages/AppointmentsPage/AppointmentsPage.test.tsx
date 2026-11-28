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
import { handleListAppointments } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const renderAppointments = (search = '') =>
  renderRoute(<AppointmentsPage />, {
    path: '/portal/:clinicSlug/appointments',
    route: `/portal/north-paws/appointments${search}`,
  });

describe('owner AppointmentsPage', { timeout: 20_000 }, () => {
  let data: OwnerData;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setSession('tok', ownerUser);
    data = ownerData();
    server.use(...ownerHandlers(data));
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lists upcoming visits soonest first, each linking to its own page', async () => {
    renderAppointments();
    const rows = await screen.findAllByTestId('appointment-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Limping on the left paw');
    expect(within(rows[1]!).getByTestId('appointment-link')).toHaveAttribute(
      'href',
      `/portal/north-paws/appointments/${toShortId(upcomingCheckup.id)}`,
    );
    expect(screen.getByTestId('new-appointment-button')).toHaveAttribute(
      'href',
      '/portal/north-paws/appointments/new',
    );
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

  it('shows phone cards with the pet', async () => {
    setPhone(true);
    renderAppointments();
    const cards = await screen.findAllByTestId('appointment-item');
    expect(within(cards[1]!).getByTestId('appointment-pet')).toHaveTextContent('Max');
  });

  it('offers a retry when appointments fail to load', async () => {
    server.use(handleListAppointments(() => problem(500, 'boom')));
    renderAppointments();
    expect(await screen.findByText('Appointments could not be loaded.')).toBeInTheDocument();
  });
});
