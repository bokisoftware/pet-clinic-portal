import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../auth/store';
import { ownerUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { maxPet } from '../../test-utils/owner-fixtures';
import { renderRoute } from '../../test-utils/router';
import { PetPhotoButton } from '.';
import {
  handleGetPetPhoto,
  handleReplacePatientPhoto,
  handleReplacePetPhoto,
} from '../../api/generated/portal/msw.gen';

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
      handleReplacePatientPhoto(({ params }) => {
        uploads.push(`patients/${String(params['id'])}`);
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

  it('labels the button by whether a photo exists', () => {
    renderRoute(<PetPhotoButton pet={maxPet} scope="pets" onError={vi.fn()} />);
    expect(screen.getByTestId('upload-photo-button')).toHaveAccessibleName('Upload photo');
    cleanup();
    const withPhoto = { ...maxPet, photoUpdatedAt: '2026-05-01T00:00:00.000Z' };
    renderRoute(<PetPhotoButton pet={withPhoto} scope="pets" onError={vi.fn()} />);
    expect(screen.getByTestId('upload-photo-button')).toHaveAccessibleName('Replace photo');
  });

  it('uploads the picked file through the endpoint of its scope', async () => {
    const onError = vi.fn();
    const { user } = renderRoute(<PetPhotoButton pet={maxPet} scope="patients" onError={onError} />);
    await user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(uploads).toEqual([`patients/${maxPet.id}`]));
    expect(onError).toHaveBeenLastCalledWith(null);
  });

  it('rejects files larger than 5 MB without uploading', async () => {
    const onError = vi.fn();
    const { user } = renderRoute(<PetPhotoButton pet={maxPet} scope="pets" onError={onError} />);
    await user.upload(screen.getByLabelText('Photo file'), png('big.png', 5 * 1024 * 1024 + 1));
    expect(onError).toHaveBeenLastCalledWith('Larger than 5 MB');
    expect(uploads).toEqual([]);
  });

  it('reports the server field message, or the API message without details', async () => {
    server.use(
      handleReplacePetPhoto(() =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION',
              message: 'Invalid',
              details: [{ path: 'file', message: 'Not an image' }],
            },
          },
          { status: 400 },
        ),
      ),
      handleReplacePatientPhoto(() =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Not your patient' } }, { status: 403 }),
      ),
    );
    const onError = vi.fn();
    const owner = renderRoute(<PetPhotoButton pet={maxPet} scope="pets" onError={onError} />);
    await owner.user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('Not an image'));
    cleanup();
    const vet = renderRoute(<PetPhotoButton pet={maxPet} scope="patients" onError={onError} />);
    await vet.user.upload(screen.getByLabelText('Photo file'), png());
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('Not your patient'));
  });
});
