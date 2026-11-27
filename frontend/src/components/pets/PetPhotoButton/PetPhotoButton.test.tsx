import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { ownerUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { maxPet } from '../../../test-utils/owner-fixtures';
import { renderRoute } from '../../../test-utils/router';
import { PetPhotoButton } from '.';
import { handleGetPetPhoto } from '../../../api/generated/msw.gen';

describe('PetPhotoButton', () => {
  const createObjectURL = URL.createObjectURL;
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:max');
    setSession('tok', ownerUser);
    server.use(handleGetPetPhoto(() => new HttpResponse(new Blob(['img'], { type: 'image/png' }))));
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    URL.createObjectURL = createObjectURL;
    clearSession();
  });

  it('labels the upload button by whether a photo exists', () => {
    renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={vi.fn()} />);
    expect(screen.getByTestId('upload-photo-button')).toHaveAccessibleName('Upload photo');
    expect(screen.getByTestId('view-photo-button')).toBeDisabled();
    cleanup();
    const withPhoto = { ...maxPet, photoUpdatedAt: '2026-05-01T00:00:00.000Z' };
    renderRoute(<PetPhotoButton pet={withPhoto} canUpload onError={vi.fn()} />);
    expect(screen.getByTestId('upload-photo-button')).toHaveAccessibleName('Replace photo');
  });

  it('opens the photo on a click and offers staff no upload', async () => {
    const withPhoto = { ...maxPet, photoUpdatedAt: '2026-05-01T00:00:00.000Z' };
    const { user } = renderRoute(<PetPhotoButton pet={withPhoto} canUpload={false} onError={vi.fn()} />);
    expect(screen.queryByTestId('upload-photo-button')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('view-photo-button'));
    expect(await screen.findByRole('dialog', { name: `Photo of ${maxPet.name}` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the upload sheet for the owner, in the demo too', async () => {
    setSession('tok', { ...ownerUser, demo: true });
    const { user } = renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={vi.fn()} />);
    await user.click(screen.getByTestId('upload-photo-button'));
    const sheet = await screen.findByTestId('upload-sheet');
    expect(sheet).toHaveTextContent('Upload photo');
    await user.click(screen.getByTestId('upload-close'));
    await waitFor(() => expect(screen.queryByTestId('upload-sheet')).not.toBeInTheDocument());
  });
});
