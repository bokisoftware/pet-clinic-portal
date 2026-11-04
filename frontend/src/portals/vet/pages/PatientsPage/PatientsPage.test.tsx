import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Patient } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { patient } from '../../../../test-utils/vet-fixtures';
import { PatientsPage } from './PatientsPage';
import {
  handleCreatePatient,
  handleListClients,
  handleListPatients,
} from '../../../../api/generated/portal/msw.gen';

const patients: Patient[] = [
  patient('d0000000-0000-4000-8000-000000000001', { name: 'Rex', species: 'dog', breed: 'Labrador' }),
  patient(
    'd0000000-0000-4000-8000-000000000002',
    { name: 'Mittens', species: 'cat', breed: null, archivedAt: '2026-01-01T00:00:00Z', microchip: null },
    { displayName: 'Peter Phillips', email: 'peter@example.com', phone: '+381 64 999 0000' },
  ),
  patient('d0000000-0000-4000-8000-000000000003', { name: 'Bunny', species: 'rabbit', breed: 'Lop' }),
];

function names() {
  return screen.getAllByTestId('patient-link').map((el) => el.textContent);
}

describe('PatientsPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', vetUser);
    server.use(handleListPatients(() => HttpResponse.json(patients)));
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('lists patients sorted by name with breed, owner and archived status', async () => {
    renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    await screen.findByTestId('patients-table');
    expect(names()).toEqual(['Bunny', 'Mittens', 'Rex']);
    const mittens = screen.getAllByTestId('patient-item')[1]!;
    expect(within(mittens).getByText('cat', { selector: '.breed' })).toBeInTheDocument();
    expect(mittens).toHaveTextContent('Peter Phillips');
    expect(mittens).toHaveTextContent('archived');
  });

  it('adds a patient and opens their page', async () => {
    server.use(
      handleListClients(() =>
        HttpResponse.json([
          {
            id: '11111111-1111-4111-8111-111111111111',
            displayName: 'Mia Owner',
            email: 'mia@test.com',
            phone: '+381 60 123 4567',
            portalActive: true,
            petCount: 1,
          },
        ]),
      ),
      handleCreatePatient(() =>
        HttpResponse.json(patient('d0000000-0000-4000-8000-000000000009', { name: 'Bo' }), { status: 201 }),
      ),
    );
    const { user } = renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    await user.click(await screen.findByTestId('add-patient-button'));
    await user.click(screen.getByTestId('client-input'));
    await user.click((await screen.findAllByTestId('client-option'))[0]!);
    await user.type(screen.getByTestId('pet-name-input'), 'Bo');
    await user.click(screen.getByTestId('save-patient-button'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/clinic\/patients\/[1-9A-Za-z]+$/),
    );
  });

  it('searches by owner phone and microchip, keeping the query in the URL', async () => {
    const { user, router } = renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    const search = await screen.findByTestId('patient-search-input');
    await user.type(search, '999');
    await waitFor(() => expect(names()).toEqual(['Mittens']));
    await waitFor(() => expect(router.state.location.search).toBe('?q=999'));
    await user.clear(search);
    await user.type(search, '9410000');
    await waitFor(() => expect(names()).toEqual(['Bunny', 'Rex']));
    await user.clear(search);
    await user.type(search, 'nobody');
    await waitFor(() =>
      expect(screen.getByTestId('patients-table-empty')).toHaveTextContent('No patients match'),
    );
  });

  it('filters by species from the toolbar and resets back to all species', async () => {
    const { user, router } = renderRoute(<PatientsPage />, {
      path: '/clinic/patients',
      route: '/clinic/patients?page=2',
    });
    await screen.findByTestId('patients-table');
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'rabbit' }));
    expect(router.state.location.search).toBe('?species=rabbit');
    await waitFor(() => expect(names()).toEqual(['Bunny']));
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'All species' }));
    expect(router.state.location.search).toBe('');
    expect(names()).toHaveLength(3);
  });

  it('sorts by every column and retries a failed load', async () => {
    const { user, router } = renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    await screen.findByTestId('patients-table');
    for (const header of ['Species', 'Age', 'Owner', 'Status']) {
      await user.click(within(screen.getByRole('columnheader', { name: header })).getByRole('button'));
      expect(router.state.location.search).toContain(`sort=${header.toLowerCase()}%3Aasc`);
    }
    cleanup();
    let attempts = 0;
    server.use(
      handleListPatients(() => {
        attempts += 1;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const failed = renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    await failed.user.click(await screen.findByTestId('retry-button'));
    await waitFor(() => expect(attempts).toBe(2));
  });

  it('opens a patient from a row click', async () => {
    const { user, router } = renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    await screen.findByTestId('patients-table');
    await user.click(screen.getAllByTestId('patient-item')[2]!);
    expect(router.state.location.pathname).toMatch(/^\/clinic\/patients\/[1-9A-Za-z]+$/);
  });

  it('shows phone cards that link to the patient', async () => {
    setPhone(true);
    renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    const cards = await screen.findAllByTestId('patient-item');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('Lop · Mia Owner');
    expect(within(cards[0]!).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/clinic\/patients\//),
    );
  });

  it('offers a retry when patients fail to load', async () => {
    server.use(
      handleListPatients(() =>
        HttpResponse.json({ error: { code: 'BOOM', message: 'down' } }, { status: 500 }),
      ),
    );
    renderRoute(<PatientsPage />, { path: '/clinic/patients' });
    expect(await screen.findByText('Patients could not be loaded.')).toBeInTheDocument();
  });
});
