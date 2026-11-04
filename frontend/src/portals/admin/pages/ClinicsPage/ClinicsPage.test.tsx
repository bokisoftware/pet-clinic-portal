import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Clinic, CreateClinicBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { adminClinics, demoClinic, northPaws, southTails, team } from '../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { ClinicsPage } from './ClinicsPage';
import {
  handleCreateClinic,
  handleListAllClinics,
  handleListClinicTeam,
} from '../../../../api/generated/portal/msw.gen';

const created: Clinic = {
  ...northPaws,
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001',
  slug: 'east-claws',
  name: 'East Claws',
};

function renderPage(route = '/admin/clinics') {
  return renderRoute(<ClinicsPage />, { path: '/admin/clinics', route, userOptions: { delay: null } });
}

describe('ClinicsPage', () => {
  let posted: CreateClinicBody[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    posted = [];
    setPhone(false);
    setSession('tok', adminUser);
    server.use(
      handleListAllClinics(() => HttpResponse.json([...adminClinics, demoClinic])),
      handleListClinicTeam(({ params }) => HttpResponse.json(params['id'] === northPaws.id ? team : [])),
      handleCreateClinic(async ({ request }) => {
        posted.push((await request.json()) as CreateClinicBody);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('lists clinics sorted by name with their status and active vet count', async () => {
    renderPage();
    const rows = await screen.findAllByTestId('clinic-item');
    expect(rows.map((row) => within(row).getByTestId('clinic-link').textContent)).toEqual([
      'North Paws',
      'South Tails',
    ]);
    expect(within(rows[0]!).getByTestId('clinic-status')).toHaveTextContent('active');
    expect(within(rows[1]!).getByTestId('clinic-status')).toHaveTextContent('inactive');
    await waitFor(() => expect(within(rows[0]!).getByText('2')).toBeInTheDocument());
    expect(within(rows[1]!).getByText('0')).toBeInTheDocument();
  });

  it('keeps the demo clinics out of the main list and shows them on their own tab', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('clinic-item');
    expect(screen.queryByText('Willow Lane Vets')).not.toBeInTheDocument();
    expect(screen.getByTestId('clinics-tab')).toHaveTextContent('Clinics (2)');
    expect(screen.getByTestId('demo-clinics-tab')).toHaveTextContent('Demo clinics (1)');
    expect(screen.queryByTestId('demo-clinics-note')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('demo-clinics-tab'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/clinics?view=demo'));
    const rows = screen.getAllByTestId('clinic-item');
    expect(rows.map((row) => within(row).getByTestId('clinic-link').textContent)).toEqual([
      'Willow Lane Vets',
    ]);
    expect(screen.getByTestId('demo-clinics-note')).toHaveTextContent('Try the demo');
    await user.click(screen.getByTestId('clinics-tab'));
    await waitFor(() => expect(screen.getAllByTestId('clinic-item')).toHaveLength(2));
  });

  it('opens on the demo clinics tab from the URL', async () => {
    renderPage('/admin/clinics?view=demo&q=nowhere');
    expect(await screen.findByTestId('clinics-table-empty')).toHaveTextContent('No demo clinics match.');
  });

  it('narrows the list by the search box and keeps the query in the URL', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('clinic-item');
    await user.type(screen.getByTestId('clinics-table-search'), 'beograd');
    await waitFor(() => expect(screen.getAllByTestId('clinic-item')).toHaveLength(1));
    await waitFor(() => expect(screen.getByTestId('clinic-link')).toHaveTextContent('South Tails'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/clinics?q=beograd'));
  });

  it('filters by status from the filter menu', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('clinic-item');
    await user.click(screen.getByTestId('status-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Inactive' }));
    expect(screen.getAllByTestId('clinic-item')).toHaveLength(1);
    expect(screen.getByTestId('status-filter')).toHaveTextContent('Status: Inactive');
    expect(screen.getByTestId('location')).toHaveTextContent('status=inactive');
  });

  it('shows an empty message when nothing matches', async () => {
    renderPage('/admin/clinics?q=nowhere');
    expect(await screen.findByTestId('clinics-table-empty')).toHaveTextContent('No clinics match.');
  });

  it('opens a clinic when its row is clicked', async () => {
    const { user } = renderPage();
    const rows = await screen.findAllByTestId('clinic-item');
    await user.click(within(rows[1]!).getByText('/portal/south-tails'));
    expect(screen.getByTestId('location')).toHaveTextContent(`/admin/clinics/${toShortId(southTails.id)}`);
  });

  it('creates a clinic with the typed details and opens it', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('clinic-item');
    await user.click(screen.getByTestId('create-clinic-button'));
    await user.type(screen.getByTestId('clinic-name-input'), 'East Claws');
    await user.type(screen.getByTestId('clinic-slug-input'), 'east-claws');
    await user.clear(screen.getByTestId('clinic-timezone-input'));
    await user.type(screen.getByTestId('clinic-timezone-input'), 'Europe/Belgrade');
    await user.type(screen.getByTestId('clinic-address-input'), 'Trg 3, Nis');
    await user.click(screen.getByTestId('save-clinic-button'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(`/admin/clinics/${toShortId(created.id)}`),
    );
    expect(posted).toEqual([
      expect.objectContaining({
        name: 'East Claws',
        slug: 'east-claws',
        timezone: 'Europe/Belgrade',
        address: 'Trg 3, Nis',
      }),
    ]);
  });

  it('shows clinics as linked cards on a phone', async () => {
    setPhone(true);
    renderPage();
    const cards = await screen.findAllByTestId('clinic-item');
    expect(cards[0]).toHaveTextContent('/portal/north-paws · Europe/Belgrade');
    expect(within(cards[0]!).getByRole('link')).toHaveAttribute(
      'href',
      `/admin/clinics/${toShortId(northPaws.id)}`,
    );
  });

  it('shows a retryable error when the clinics cannot be loaded', async () => {
    server.use(
      handleListAllClinics(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    const { user } = renderPage();
    expect(await screen.findByText('Clinics could not be loaded.')).toBeInTheDocument();
    server.use(handleListAllClinics(() => HttpResponse.json([...adminClinics, demoClinic])));
    await user.click(screen.getByTestId('retry-button'));
    expect(await screen.findAllByTestId('clinic-item')).toHaveLength(2);
  });
});
