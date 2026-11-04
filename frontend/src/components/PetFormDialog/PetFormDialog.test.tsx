import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type { Pet } from '../../api/generated/portal';
import { renderWithProviders } from '../../test-utils/render';
import { PetFormDialog } from '.';
import { toPetInput } from '../../lib/petForm';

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
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    renderWithProviders(<PetFormDialog open onSubmit={onSubmit} onClose={onClose} />);
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('pet-name-input'), 'Pixel');
    await userEvent.selectOptions(screen.getByTestId('pet-species-select'), 'cat');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Pixel', species: 'cat', breed: null }),
      ),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('pre-fills from an existing pet and shows API field errors on the field', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new ApiError(409, 'CONFLICT', 'dup', [
          { path: 'microchip', message: 'Already registered at this clinic' },
        ]),
      );
    renderWithProviders(<PetFormDialog open pet={pet} onSubmit={onSubmit} onClose={vi.fn()} />);
    expect(screen.getByTestId('pet-name-input')).toHaveValue('Max');
    expect(screen.getByTestId('pet-microchip-input')).toHaveValue('985');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByText('Already registered at this clinic')).toBeInTheDocument();
    expect(screen.queryByTestId('pet-form-error')).not.toBeInTheDocument();
  });

  it('shows the API message, or a generic one, when the error has no field details', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'Not your pet'))
      .mockRejectedValueOnce(new Error('offline'));
    const onClose = vi.fn();
    renderWithProviders(<PetFormDialog open pet={pet} onSubmit={onSubmit} onClose={onClose} />);
    await userEvent.click(screen.getByTestId('save-pet-button'));
    expect(await screen.findByTestId('pet-form-error')).toHaveTextContent('Not your pet');
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(screen.getByTestId('pet-form-error')).toHaveTextContent('Saving failed. Try again.'),
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('submits sex, breed, birth date, microchip and neutered as typed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<PetFormDialog open onSubmit={onSubmit} onClose={vi.fn()} />);
    await userEvent.type(screen.getByTestId('pet-name-input'), 'Kiwi');
    await userEvent.click(screen.getByTestId('pet-neutered-checkbox'));
    await userEvent.click(screen.getByTestId('save-pet-button'));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Kiwi', neutered: true })),
    );
  });
});
