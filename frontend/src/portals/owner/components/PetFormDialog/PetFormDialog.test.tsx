import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreatePetBody, Pet } from '../../../../api/generated';
import { handleCreatePet, handleUpdatePet } from '../../../../api/generated/msw.gen';
import { server } from '../../../../test-utils/msw';
import { problem } from '../../../../test-utils/problems';
import { renderWithProviders } from '../../../../test-utils/render';
import { PetFormDialog } from '.';
import { toPetInput } from '../../../../lib/petForm';

const pet: Pet = {
  id: 'p1',
  ownerId: 'o1',
  clinicId: 'c1',
  name: 'Max',
  species: 'dog',
  breed: 'Labrador',
  sex: 'male',
  birthDate: '2019-05-14',
  neutered: true,
  microchip: '985',
  archivedAt: null,
  photoUpdatedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('PetFormDialog', { timeout: 20000 }, () => {
  let sent: CreatePetBody[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    sent = [];
    server.use(
      handleCreatePet(async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(pet, { status: 201 });
      }),
    );
  });
  afterEach(() => server.resetHandlers());

  it('maps empty optional fields to null', () => {
    expect(
      toPetInput({
        name: ' Max ',
        species: 'dog',
        sex: 'male',
        breed: '',
        birthDate: '',
        microchip: ' ',
        neutered: false,
      }),
    ).toEqual({
      name: 'Max',
      species: 'dog',
      sex: 'male',
      breed: null,
      birthDate: null,
      microchip: null,
      neutered: false,
    });
  });

  it('requires a name and submits the mapped values, then closes', async () => {
    const onClose = vi.fn();
    renderWithProviders(<PetFormDialog open onClose={onClose} />);
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByText('Required')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('pet-name-input'), 'Pixel');
    await userEvent.selectOptions(screen.getByTestId('pet-species-select'), 'cat');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(sent).toContainEqual(expect.objectContaining({ name: 'Pixel', species: 'cat', breed: null })),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('offers only the name of an existing pet and sends only that', async () => {
    const sent: unknown[] = [];
    server.use(
      handleUpdatePet(async ({ request }) => {
        sent.push(await request.json());
        return problem(400, 'bad', [{ path: 'name', message: 'Too long' }]);
      }),
    );
    renderWithProviders(<PetFormDialog open pet={pet} onClose={vi.fn()} />);
    expect(screen.getByTestId('pet-name-input')).toHaveValue('Max');
    expect(screen.queryByTestId('pet-microchip-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pet-species-select')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByText('Too long')).toBeInTheDocument();
    expect(sent).toEqual([{ name: 'Max' }]);
    expect(screen.queryByTestId('pet-form-error')).not.toBeInTheDocument();
  });

  it('shows the API message, or a generic one, when the error has no field details', async () => {
    server.use(
      handleUpdatePet(() => problem(403, 'Not your pet'), { once: true }),
      handleUpdatePet(() => HttpResponse.error()),
    );
    const onClose = vi.fn();
    renderWithProviders(<PetFormDialog open pet={pet} onClose={onClose} />);
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByTestId('pet-form-error')).toHaveTextContent('Not your pet');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(screen.getByTestId('pet-form-error')).toHaveTextContent('Saving failed. Try again.'),
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks an owner only for name, species and breed when adding a pet', async () => {
    renderWithProviders(<PetFormDialog open onClose={vi.fn()} />);
    for (const id of ['pet-microchip-input', 'pet-neutered-checkbox', 'pet-sex-select'])
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('pet-name-input'), 'Kiwi');
    await userEvent.type(screen.getByTestId('pet-breed-input'), 'Budgie');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(sent).toContainEqual({ name: 'Kiwi', species: 'dog', sex: 'unknown', breed: 'Budgie' }),
    );
  });
});
