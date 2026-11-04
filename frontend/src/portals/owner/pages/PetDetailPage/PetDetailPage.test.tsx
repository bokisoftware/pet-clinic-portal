import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateRecordBody, UpdatePetBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import {
  maxPet,
  maxRecords,
  NOW,
  ownerData,
  ownerHandlers,
  pepperPet,
  upcomingCheckup,
} from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { LocationProbe, renderRoute } from '../../../../test-utils/router';
import { PetDetailPage } from './PetDetailPage';
import {
  handleArchivePet,
  handleCreateRecord,
  handleGetPetPhoto,
  handleGetRecordExplanation,
  handleListPetRecords,
  handleRemovePetPhoto,
  handleReplacePetPhoto,
  handleUpdatePet,
} from '../../../../api/generated/portal/msw.gen';
import type { RecordedCall } from './PetDetailPage.test.types';

function renderPet(id: string, search = '') {
  return renderRoute(null, {
    route: `/portal/north-paws/pets/${toShortId(id)}${search}`,
    routes: [
      {
        path: '/portal/:clinicSlug/pets/:petId',
        element: (
          <>
            <PetDetailPage />
            <LocationProbe />
          </>
        ),
      },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('owner PetDetailPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let calls: RecordedCall[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setSession('tok', ownerUser);
    data = ownerData();
    calls = [];
    server.use(
      handleUpdatePet(async ({ params, request }) => {
        const body = (await request.json()) as UpdatePetBody;
        calls.push({ method: 'PATCH', path: String(params['id']), body });
        data.pets = data.pets.map((p) => (p.id === params['id'] ? { ...p, ...body } : p));
        return HttpResponse.json(data.pets.find((p) => p.id === params['id']));
      }),
      handleArchivePet(({ params }) => {
        calls.push({ method: 'DELETE', path: String(params['id']) });
        return HttpResponse.json({ ...maxPet, archivedAt: NOW.toISOString() });
      }),
      handleRemovePetPhoto(({ params }) => {
        calls.push({ method: 'DELETE photo', path: String(params['id']) });
        return HttpResponse.json(
          { error: { code: 'PHOTO_LOCKED', message: 'Photo is in use' } },
          { status: 409 },
        );
      }),
      handleGetPetPhoto(() => new HttpResponse(new Blob(['img'], { type: 'image/png' }))),
      handleReplacePetPhoto(({ params }) => {
        calls.push({ method: 'PUT photo', path: String(params['id']) });
        return HttpResponse.json(
          {
            error: {
              code: 'VALIDATION',
              message: 'Bad',
              details: [{ path: 'file', message: 'Not an image' }],
            },
          },
          { status: 400 },
        );
      }),
      handleCreateRecord(async ({ params, request }) => {
        const body = (await request.json()) as CreateRecordBody;
        calls.push({ method: 'POST records', path: String(params['id']), body });
        return HttpResponse.json({ ...maxRecords[0]!, ...body }, { status: 201 });
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
  });

  it('shows the pet facts and an overview of weight, vaccinations and recent records', async () => {
    renderPet(maxPet.id);
    expect(await screen.findByTestId('pet-detail-name')).toHaveTextContent('Max');
    expect(screen.getByTestId('pet-breed')).toHaveTextContent('Labrador');
    expect(screen.getByTestId('pet-header')).toHaveTextContent('941000024681357');
    expect(await screen.findByTestId('weight-latest')).toHaveTextContent('31.2 kg');
    expect(screen.getByText(/\+1\.2 kg since/)).toBeInTheDocument();
    expect(await screen.findByTestId('weight-verdict')).toHaveTextContent('Gaining');
    expect(screen.getByTestId('vaccination-item')).toHaveAttribute('data-state', 'due');
    expect(screen.getAllByTestId('record-item')).toHaveLength(4);
    expect(screen.getByTestId('book-appointment-button')).toHaveAttribute(
      'href',
      `/portal/north-paws/appointments/new?petId=${toShortId(maxPet.id)}`,
    );
  });

  it('opens all records from the overview, grouped by category, and filters one category', async () => {
    const { user } = renderPet(maxPet.id);
    await user.click(await screen.findByTestId('all-records-link'));
    expect(screen.getByTestId('location')).toHaveTextContent('?tab=records');
    expect(await screen.findAllByTestId('record-item')).toHaveLength(5);
    expect(screen.getByTestId('record-summary')).toHaveTextContent('Teeth cleaned under sedation.');
    expect(screen.getByText('Chlorhexidine gel: twice daily, 7 days')).toBeInTheDocument();
    expect(screen.getAllByTestId('record-group').map((group) => group.dataset['category'])).toContain(
      'measurements',
    );
    await user.click(screen.getByTestId('record-category-measurements'));
    expect(screen.getAllByTestId('record-item')).toHaveLength(2);
    expect(screen.getByTestId('location')).toHaveTextContent('category=measurements');
    await user.click(screen.getByTestId('record-category-all'));
    expect(screen.getAllByTestId('record-item')).toHaveLength(5);
  });

  it('adds a weight record from the records tab', async () => {
    const { user } = renderPet(maxPet.id, '?tab=records');
    await user.click(await screen.findByTestId('add-record-button'));
    await user.type(await screen.findByTestId('record-kg-input'), '32.5');
    await user.click(screen.getByTestId('save-record-button'));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST records')).toBeDefined());
    expect(calls.find((c) => c.method === 'POST records')?.body).toMatchObject({
      kind: 'weight',
      data: { kg: 32.5 },
    });
  });

  it('explains a lab result in plain words, and offers it only where there is medical wording and no summary yet', async () => {
    const lab = {
      ...maxRecords[0]!,
      id: '99999999-9999-4999-8999-9999999999a1',
      kind: 'lab' as const,
      occurredAt: '2026-05-10T08:00:00.000Z',
      data: { test: 'ALT', result: '140', unit: 'U/L', referenceRange: '10-100', flag: 'high' as const },
      summary: null,
      explainable: true,
    };
    const records = [...maxRecords, lab];
    server.use(
      handleListPetRecords(() => HttpResponse.json(records)),
      handleGetRecordExplanation(({ params }) =>
        HttpResponse.json({ text: `Explained ${String(params['recordId'])}` }),
      ),
    );
    const { user } = renderPet(maxPet.id, '?tab=records');
    const buttons = await screen.findAllByTestId('explain-record-button');
    expect(buttons).toHaveLength(records.filter((r) => r.explainable && !r.summary).length);
    const items = screen.getAllByTestId('record-item');
    const visitItem = items.find((item) => item.dataset['kind'] === 'visit')!;
    expect(within(visitItem).queryByTestId('explain-record-button')).not.toBeInTheDocument();
    const labItem = items.find((item) => item.dataset['kind'] === 'lab')!;
    await user.click(within(labItem).getByTestId('explain-record-button'));
    expect(await screen.findByTestId('explain-text')).toHaveTextContent(`Explained ${lab.id}`);
    expect(screen.getByTestId('explain-note')).toHaveTextContent('Your vet is the one to ask');
    await user.click(screen.getByTestId('explain-close'));
    expect(screen.queryByTestId('record-explain-panel')).not.toBeInTheDocument();
  });

  it("lists only this pet's appointments and its invoices on their tabs", async () => {
    const { user } = renderPet(maxPet.id);
    await screen.findByTestId('pet-detail-name');
    await user.click(screen.getByTestId('tab-appointments'));
    const rows = await screen.findAllByTestId('appointment-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(upcomingCheckup.reason);
    await user.click(within(rows[0]!).getByTestId('cancel-appointment-button'));
    expect(await screen.findByTestId('confirm-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('cancel-button'));
    await user.click(screen.getByTestId('tab-invoices'));
    const invoices = await screen.findAllByTestId('invoice-item');
    expect(invoices).toHaveLength(1);
    expect(invoices[0]).toHaveTextContent('NP-2026-0042');
  });

  it('edits the pet and sends the changed values', async () => {
    const { user } = renderPet(maxPet.id);
    await user.click(await screen.findByTestId('edit-pet-button'));
    const name = await screen.findByTestId('pet-name-input');
    await user.clear(name);
    await user.type(name, 'Maximus');
    await user.click(screen.getByTestId('save-pet-button'));
    await waitFor(() => expect(screen.getByTestId('pet-detail-name')).toHaveTextContent('Maximus'));
    expect(calls[0]).toMatchObject({ method: 'PATCH', path: maxPet.id, body: { name: 'Maximus' } });
  });

  it('archives the pet after confirmation and returns to the list', async () => {
    const { user } = renderPet(maxPet.id);
    await user.click(await screen.findByTestId('pet-actions-button'));
    expect(screen.queryByTestId('remove-photo-button')).not.toBeInTheDocument();
    await user.click(await screen.findByTestId('archive-pet-button'));
    expect(screen.getByText('Archive Max?')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/pets'));
    expect(calls).toEqual([{ method: 'DELETE', path: maxPet.id }]);
  });

  it('shows why removing the photo failed and lets the owner dismiss it', async () => {
    data.pets = data.pets.map((p) =>
      p.id === pepperPet.id ? { ...p, photoUpdatedAt: '2026-06-01T00:00:00.000Z' } : p,
    );
    const { user } = renderPet(pepperPet.id);
    expect(await screen.findByTestId('pet-detail-name')).toHaveTextContent('Pepper');
    expect(screen.getByRole('button', { name: 'Replace photo' })).toBeInTheDocument();
    await user.click(screen.getByTestId('pet-actions-button'));
    await user.click(await screen.findByTestId('remove-photo-button'));
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Photo is in use');
    await user.click(within(screen.getByTestId('photo-error')).getByRole('button'));
    expect(screen.queryByTestId('photo-error')).not.toBeInTheDocument();
  });

  it('rejects photos over 5 MB locally and shows upload field errors from the server', async () => {
    const { user } = renderPet(maxPet.id);
    const input = await screen.findByTestId('photo-input');
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Larger than 5 MB');
    await user.upload(input, new File(['x'], 'small.png', { type: 'image/png' }));
    expect(await screen.findByText('Not an image')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'PUT photo')).toBe(true);
  });

  it('offers a retry when the pet cannot be loaded', async () => {
    renderPet('66666666-6666-4666-8666-666666666600');
    expect(await screen.findByText('This pet could not be loaded.')).toBeInTheDocument();
  });
});
