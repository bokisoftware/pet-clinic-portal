import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CreatePetBody, Pet } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { maxPet, ownerData, ownerHandlers } from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { renderRoute } from '../../../../test-utils/router';
import { PetListPage } from './PetListPage';
import { handleCreatePet, handleListPets } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const renderPets = (search = '') =>
  renderRoute(<PetListPage />, {
    path: '/portal/:clinicSlug/pets',
    route: `/portal/north-paws/pets${search}`,
  });

function manyPets(): Pet[] {
  const names = ['Max', 'Pepper', 'Luna', 'Rocky', 'Kiwi', 'Biscuit', 'Nala'];
  return names.map((name, index) => ({
    ...maxPet,
    id: `66666666-6666-4666-8666-6666666667${String(index).padStart(2, '0')}`,
    name,
    breed: index === 2 ? 'Siamese' : maxPet.breed,
  }));
}

describe('owner PetListPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let created: CreatePetBody[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    data = ownerData();
    created = [];
    server.use(
      handleCreatePet(async ({ request }) => {
        const body = (await request.json()) as CreatePetBody;
        created.push(body);
        const pet: Pet = {
          ...maxPet,
          ...body,
          id: '66666666-6666-4666-8666-666666666699',
          breed: body.breed ?? null,
          birthDate: body.birthDate ?? null,
          microchip: body.microchip ?? null,
          neutered: body.neutered ?? false,
        };
        data.pets = [...data.pets, pet];
        return HttpResponse.json(pet, { status: 201 });
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('shows a card per pet with kind and facts linking to the pet', async () => {
    renderPets();
    const cards = await screen.findAllByTestId('pet-item');
    expect(cards).toHaveLength(2);
    expect([...cards[0]!.querySelectorAll('.kind .dot-list-item')].map((item) => item.textContent)).toEqual([
      'Dog',
      'Labrador',
    ]);
    expect(cards[0]).toHaveTextContent('Male');
    expect(screen.getAllByTestId('pet-link')[0]).toHaveAttribute(
      'href',
      `/portal/north-paws/pets/${toShortId(maxPet.id)}`,
    );
    expect(screen.queryByTestId('pet-search-input')).not.toBeInTheDocument();
  });

  it('adds a pet through the dialog and shows it in the list', async () => {
    const { user } = renderPets();
    await screen.findAllByTestId('pet-item');
    await user.click(screen.getByTestId('add-pet-button'));
    await user.type(await screen.findByTestId('pet-name-input'), 'Kiwi');
    await user.selectOptions(screen.getByTestId('pet-species-select'), 'bird');
    await user.click(screen.getByTestId('save-pet-button'));
    await waitFor(() => expect(screen.getAllByTestId('pet-item')).toHaveLength(3));
    expect(created[0]).toMatchObject({ name: 'Kiwi', species: 'bird' });
  });

  it('offers search from seven pets and filters by name or breed in the URL', async () => {
    data.pets = manyPets();
    const { user } = renderPets();
    await user.type(await screen.findByTestId('pet-search-input'), 'siam');
    expect(screen.getByTestId('location')).toHaveTextContent('?q=siam');
    expect(screen.getAllByTestId('pet-item')).toHaveLength(1);
    await user.clear(screen.getByTestId('pet-search-input'));
    expect(screen.getAllByTestId('pet-item')).toHaveLength(7);
    await user.type(screen.getByTestId('pet-search-input'), 'zzz');
    expect(screen.getByTestId('pet-search-empty')).toBeInTheDocument();
  });

  it('shows an empty state that opens the add dialog', async () => {
    data.pets = [];
    const { user } = renderPets();
    await screen.findByTestId('pet-list-empty');
    await user.click(screen.getAllByRole('button', { name: 'Add pet' })[1]!);
    expect(await screen.findByTestId('pet-form-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('pet-list-empty')).toBeInTheDocument();
  });

  it('offers a retry when pets fail to load', async () => {
    server.use(handleListPets(() => problem(500, 'x')));
    renderPets();
    expect(await screen.findByText('Your pets could not be loaded.')).toBeInTheDocument();
  });
});
