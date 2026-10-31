import { cleanup, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pet } from '../../api/types'
import { clearSession, setSession } from '../../auth/store'
import { ownerUser } from '../../test-utils/fixtures'
import { server } from '../../test-utils/msw'
import { renderRoute } from '../../test-utils/router'
import { PetPhotoPanel } from '.'

const fullPet: Pet = {
  id: 'p1',
  ownerId: ownerUser.id,
  clinicId: 'c1',
  name: 'Max',
  species: 'dog',
  breed: 'Labrador',
  sex: 'male',
  birthDate: '2019-05-14',
  neutered: true,
  microchip: null,
  archivedAt: null,
  photoUpdatedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
}

function png(name = 'max.png', bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' })
}

describe('PetPhotoPanel', () => {
  let uploads: string[] = []
  let deletes = 0
  const createObjectURL = URL.createObjectURL
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => server.close())
  beforeEach(() => {
    uploads = []
    deletes = 0
    URL.createObjectURL = vi.fn(() => 'blob:max')
    setSession('tok', ownerUser)
    server.use(
      http.get('/api/v1/pets/:id/photo', () => new HttpResponse(new Blob(['img'], { type: 'image/png' }))),
      http.put('/api/v1/pets/:id/photo', ({ params }) => {
        uploads.push(String(params['id']))
        return HttpResponse.json({ ...fullPet, photoUpdatedAt: '2026-06-01T00:00:00.000Z' })
      }),
      http.put('/api/v1/patients/:id/photo', async () =>
        HttpResponse.json({ ...fullPet, photoUpdatedAt: '2026-06-01T00:00:00.000Z' }),
      ),
      http.delete('/api/v1/pets/:id/photo', () => {
        deletes++
        return HttpResponse.json({ ...fullPet, photoUpdatedAt: null })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    server.resetHandlers()
    URL.createObjectURL = createObjectURL
    clearSession()
  })

  it('offers an upload without a photo and no remove button', () => {
    renderRoute(<PetPhotoPanel pet={fullPet} scope="pets" canRemove />)
    expect(screen.getByTestId('upload-photo-button')).toHaveTextContent('Upload photo')
    expect(screen.queryByTestId('remove-photo-button')).not.toBeInTheDocument()
  })

  it('uploads the picked file for the pet', async () => {
    const { user } = renderRoute(<PetPhotoPanel pet={fullPet} scope="pets" canRemove />)
    await user.upload(screen.getByLabelText('Photo file'), png())
    await waitFor(() => expect(uploads).toEqual(['p1']))
    expect(screen.queryByTestId('photo-error')).not.toBeInTheDocument()
  })

  it('rejects files larger than 5 MB without uploading', async () => {
    const { user } = renderRoute(<PetPhotoPanel pet={fullPet} scope="pets" canRemove />)
    await user.upload(screen.getByLabelText('Photo file'), png('big.png', 5 * 1024 * 1024 + 1))
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Larger than 5 MB')
    expect(uploads).toEqual([])
  })

  it('shows the server field message when the upload is rejected and can dismiss it', async () => {
    server.use(
      http.put('/api/v1/pets/:id/photo', () =>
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
    )
    const { user } = renderRoute(<PetPhotoPanel pet={fullPet} scope="pets" canRemove />)
    await user.upload(screen.getByLabelText('Photo file'), png())
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Not an image')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByTestId('photo-error')).not.toBeInTheDocument()
  })

  it('shows the API message for errors without field details', async () => {
    server.use(
      http.put('/api/v1/patients/:id/photo', () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Not your patient' } }, { status: 403 }),
      ),
    )
    const { user } = renderRoute(<PetPhotoPanel pet={fullPet} scope="patients" canRemove={false} />)
    await user.upload(screen.getByLabelText('Photo file'), png())
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('Not your patient')
  })

  it('replaces and removes an existing photo', async () => {
    const withPhoto = { ...fullPet, photoUpdatedAt: '2026-05-01T00:00:00.000Z' }
    const { user } = renderRoute(<PetPhotoPanel pet={withPhoto} scope="pets" canRemove />)
    expect(screen.getByTestId('upload-photo-button')).toHaveTextContent('Replace photo')
    await user.click(screen.getByTestId('remove-photo-button'))
    await waitFor(() => expect(deletes).toBe(1))
  })

  it('shows an error when removing fails', async () => {
    server.use(
      http.delete('/api/v1/pets/:id/photo', () =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'No photo' } }, { status: 404 }),
      ),
    )
    const withPhoto = { ...fullPet, photoUpdatedAt: '2026-05-01T00:00:00.000Z' }
    const { user } = renderRoute(<PetPhotoPanel pet={withPhoto} scope="pets" canRemove />)
    await user.click(screen.getByTestId('remove-photo-button'))
    expect(await screen.findByTestId('photo-error')).toHaveTextContent('No photo')
  })
})
