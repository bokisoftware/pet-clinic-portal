import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { ownerUser } from '../../../test-utils/fixtures';
import { server } from '../../../test-utils/msw';
import { maxPet } from '../../../test-utils/owner-fixtures';
import { renderRoute } from '../../../test-utils/router';
import { PetPhotoButton } from '.';
import { handleGetPetPhoto, handleReplacePetPhoto } from '../../../api/generated/msw.gen';
import { problem } from '../../../test-utils/problems';

function png(name = 'max.png', bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' });
}

describe('PetPhotoButton', () => {
  let uploads: string[] = [];
  const createObjectURL = URL.createObjectURL;
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    uploads = [];
    URL.createObjectURL = vi.fn(() => 'blob:max');
    setSession('tok', ownerUser);
    server.use(
      handleGetPetPhoto(() => new HttpResponse(new Blob(['img'], { type: 'image/png' }))),
      handleReplacePetPhoto(({ params }) => {
        uploads.push(`pets/${String(params['id'])}`);
        return HttpResponse.json({ ...maxPet, photoUpdatedAt: '2026-06-01T00:00:00.000Z' });
      }),
    );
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
    expect(screen.queryByLabelText('Photo file')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('view-photo-button'));
    expect(await screen.findByRole('dialog', { name: `Photo of ${maxPet.name}` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('offers no upload in the demo', () => {
    setSession('tok', { ...ownerUser, demo: true });
    renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={vi.fn()} />);
    expect(screen.queryByTestId('upload-photo-button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Photo file')).not.toBeInTheDocument();
  });

  it('uploads the picked file for the owner', async () => {
    const onError = vi.fn();
    const { user } = renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={onError} />);
    await user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(uploads).toEqual([`pets/${maxPet.id}`]));
    expect(onError).toHaveBeenLastCalledWith(null);
  });

  it('reports the server field message, or the API message without details', async () => {
    server.use(
      handleReplacePetPhoto(() => problem(400, 'Invalid', [{ path: 'file', message: 'Not an image' }])),
    );
    const onError = vi.fn();
    const first = renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={onError} />);
    await first.user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('Not an image'));
    cleanup();
    server.use(handleReplacePetPhoto(() => problem(403, 'Not your pet')));
    const second = renderRoute(<PetPhotoButton pet={maxPet} canUpload onError={onError} />);
    await second.user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('Not your pet'));
  });
});
