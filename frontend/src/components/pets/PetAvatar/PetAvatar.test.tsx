import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { ownerUser, vetUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { renderRoute } from '../../../test-utils/router';
import { PetAvatar } from '.';
import { handleGetPatientPhoto, handleGetPetPhoto } from '../../../api/generated/msw.gen';

const pet = { id: 'p1', name: 'Max', species: 'dog' as const, photoUpdatedAt: '2026-05-01T00:00:00.000Z' };

describe('PetAvatar', () => {
  const requests: string[] = [];
  const createObjectURL = URL.createObjectURL;
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    requests.length = 0;
    URL.createObjectURL = vi.fn(() => 'blob:max-photo');
    server.use(
      handleGetPetPhoto(({ request }) => {
        requests.push(request.url);
        return new HttpResponse(new Blob(['img'], { type: 'image/png' }));
      }),
      handleGetPatientPhoto(({ request }) => {
        requests.push(request.url);
        return new HttpResponse(new Blob(['img'], { type: 'image/png' }));
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    URL.createObjectURL = createObjectURL;
    clearSession();
  });

  it('shows a species icon when the pet has no photo and fetches nothing', () => {
    setSession('tok', ownerUser);
    renderRoute(<PetAvatar pet={{ ...pet, photoUpdatedAt: null }} size="sm" className="extra" />);
    const avatar = screen.getByRole('img', { name: 'No photo of Max' });
    expect(avatar).toHaveClass('pet-avatar', 'sm', 'dog', 'extra');
    expect(avatar).toHaveAttribute('data-has-photo', 'false');
    expect(avatar.querySelector('svg')).toHaveAttribute('data-glyph', 'dog');
    expect(screen.queryByTestId('pet-photo-img')).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it('shows the paw when the species is other', () => {
    setSession('tok', ownerUser);
    renderRoute(<PetAvatar pet={{ ...pet, species: 'other', photoUpdatedAt: null }} />);
    const avatar = screen.getByRole('img', { name: 'No photo of Max' });
    expect(avatar.querySelector('svg')).toHaveAttribute('data-glyph', 'paw');
  });

  it('loads an owner pet photo from the pets endpoint', async () => {
    setSession('tok', ownerUser);
    renderRoute(<PetAvatar pet={pet} />);
    expect(await screen.findByRole('img', { name: 'Photo of Max' })).toHaveClass('has-photo');
    expect(screen.getByTestId('pet-photo-img')).toHaveAttribute('src', 'blob:max-photo');
    expect(screen.getByTestId('pet-avatar').querySelector('svg')).toBeNull();
    expect(requests[0]).toMatch(/\/api\/v1\/pets\/p1\/photo$/);
  });

  it('loads a vet patient photo with the clinic scope', async () => {
    setSession('tok', vetUser);
    renderRoute(<PetAvatar pet={pet} clinicId="c9" />);
    await waitFor(() => expect(screen.getByTestId('pet-photo-img')).toBeInTheDocument());
    expect(requests[0]).toMatch(/\/api\/v1\/patients\/p1\/photo\?clinicId=c9$/);
  });
});
