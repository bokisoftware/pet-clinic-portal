import { cleanup, screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { NOW, ownerData, ownerHandlers, pepperPet } from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { renderRoute } from '../../../../test-utils/router';
import { HomePage } from './HomePage';
import {
  handleListAppointments,
  handleListPetRecords,
  handleListPets,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const renderHome = () =>
  renderRoute(<HomePage />, { path: '/portal/:clinicSlug/home', route: '/portal/north-paws/home' });

describe('owner HomePage', () => {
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
  });

  it('shows a tile per pet linking to the pet by short id', async () => {
    renderHome();
    const tiles = await screen.findAllByTestId('home-pet-item');
    expect(tiles).toHaveLength(2);
    expect(within(tiles[1]!).getByRole('link')).toHaveAttribute(
      'href',
      `/portal/north-paws/pets/${toShortId(pepperPet.id)}`,
    );
    expect(tiles[0]).toHaveTextContent(/^Max$/);
    expect(tiles[1]).toHaveTextContent(/^Pepper$/);
  });

  it('lists open upcoming visits soonest first and leaves out past ones', async () => {
    renderHome();
    const items = await screen.findAllByTestId('home-appointment-item');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Limping on the left paw');
    expect(items[0]).toHaveTextContent('Pepper');
    expect(items[1]).toHaveTextContent('Annual check-up');
    expect(screen.queryByText('Dental cleaning')).not.toBeInTheDocument();
  });

  it('shows overdue and due vaccinations first-due first with a prefilled booking link', async () => {
    renderHome();
    const due = await screen.findAllByTestId('vaccination-item');
    expect(due.map((item) => item.getAttribute('data-state'))).toEqual(['overdue', 'due']);
    expect(due[0]).toHaveTextContent('Pepper');
    expect(due[0]).toHaveTextContent('Feline flu');
    expect(within(due[0]!).getByTestId('book-vaccination-button')).toHaveAttribute(
      'href',
      `/portal/north-paws/appointments/new?petId=${toShortId(pepperPet.id)}&reason=Feline+flu+vaccination`,
    );
  });

  it('shows empty states when there are no pets or bookings', async () => {
    data.pets = [];
    data.appointments = [];
    renderHome();
    expect(await screen.findByTestId('home-pets-empty')).toBeInTheDocument();
    expect(await screen.findByTestId('home-upcoming-empty')).toBeInTheDocument();
    expect(screen.getByTestId('home-due-empty')).toBeInTheDocument();
    expect(screen.getByTestId('home-book-button')).toHaveAttribute(
      'href',
      '/portal/north-paws/appointments/new',
    );
  });

  it('offers a retry when pets fail and recovers', async () => {
    let calls = 0;
    server.use(
      handleListPets(() => {
        calls++;
        return calls === 1 ? problem(500, 'boom') : HttpResponse.json(data.pets);
      }),
    );
    const { user } = renderHome();
    await user.click(await screen.findByTestId('retry-button'));
    expect(await screen.findAllByTestId('home-pet-item')).toHaveLength(2);
  });

  it('shows retryable errors for failed appointments and vaccinations', async () => {
    server.use(
      handleListAppointments(() => problem(500, 'boom')),
      handleListPetRecords(() => problem(500, 'boom')),
    );
    renderHome();
    expect(await screen.findByText('Appointments could not be loaded.')).toBeInTheDocument();
    expect(await screen.findByText('Vaccinations could not be loaded.')).toBeInTheDocument();
  });
});
