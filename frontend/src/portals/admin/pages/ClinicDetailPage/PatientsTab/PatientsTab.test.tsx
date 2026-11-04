import { screen, within, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../../auth/store';
import { northPaws, patients } from '../../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../../test-utils/fixtures';
import { setPhone } from '../../../../../test-utils/media';
import { server } from '../../../../../test-utils/msw';
import { renderRoute } from '../../../../../test-utils/router';
import { PatientsTab } from './PatientsTab';
import { handleListPatients } from '../../../../../api/generated/portal/msw.gen';

function petNames() {
  return screen.getAllByTestId('patient-item').map((row) => row.querySelector('.pet-name')?.textContent);
}

describe('PatientsTab', () => {
  let queries: URLSearchParams[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    queries = [];
    setPhone(false);
    setSession('tok', adminUser);
    server.use(
      handleListPatients(({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return HttpResponse.json(patients);
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('loads the clinic’s patients including archived ones, sorted by pet name', async () => {
    renderRoute(<PatientsTab clinicId={northPaws.id} />);
    await screen.findAllByTestId('patient-item');
    expect(petNames()).toEqual(['Kiki', 'Luna', 'Rex']);
    expect(queries[0]?.get('clinicId')).toBe(northPaws.id);
    expect(queries[0]?.get('includeArchived')).toBe('true');
    const rex = screen.getAllByTestId('patient-item')[2]!;
    expect(rex).toHaveTextContent('Dog · Labrador');
    expect(rex).toHaveTextContent('Mia Owner');
    expect(within(screen.getAllByTestId('patient-item')[0]!).getByText('archived')).toBeInTheDocument();
  });

  it('searches by owner and microchip', async () => {
    const { user } = renderRoute(<PatientsTab clinicId={northPaws.id} />);
    await screen.findAllByTestId('patient-item');
    await user.type(screen.getByTestId('patients-search'), 'price');
    await waitFor(() => expect(petNames()).toEqual(['Luna']));
    await user.clear(screen.getByTestId('patients-search'));
    await user.type(screen.getByTestId('patients-search'), '94100000001');
    await waitFor(() => expect(petNames()).toEqual(['Rex']));
  });

  it('filters by species and by archived status', async () => {
    const { user } = renderRoute(<PatientsTab clinicId={northPaws.id} />);
    await screen.findAllByTestId('patient-item');
    await user.click(screen.getByTestId('species-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Cat' }));
    expect(petNames()).toEqual(['Luna']);
    await user.click(screen.getByTestId('species-filter'));
    await user.click(screen.getByTestId('species-filter-all'));
    await user.click(screen.getByTestId('pet-status-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Archived' }));
    expect(petNames()).toEqual(['Kiki']);
  });

  it('distinguishes an empty clinic from an empty filter result', async () => {
    server.use(handleListPatients(() => HttpResponse.json([])));
    renderRoute(<PatientsTab clinicId={northPaws.id} />);
    expect(await screen.findByTestId('patients-empty')).toHaveTextContent('No patients yet.');
  });

  it('says no patients match a search', async () => {
    renderRoute(<PatientsTab clinicId={northPaws.id} />, { route: '/?q=zzz' });
    expect(await screen.findByTestId('patients-empty')).toHaveTextContent('No patients match.');
  });

  it('shows an error when patients cannot be loaded', async () => {
    server.use(
      handleListPatients(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    renderRoute(<PatientsTab clinicId={northPaws.id} />);
    expect(await screen.findByText('Patients could not be loaded.')).toBeInTheDocument();
  });

  it('shows patient cards on a phone', async () => {
    setPhone(true);
    renderRoute(<PatientsTab clinicId={northPaws.id} />);
    const cards = await screen.findAllByTestId('patient-item');
    expect(cards[0]).toHaveTextContent('Bird · Jennifer Jones');
    expect(cards[0]).toHaveTextContent('archived');
  });
});
