import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FileResponse } from '../../api/generated/documents';
import { clearSession, setSession } from '../../auth/store';
import { vetUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { renderRoute } from '../../test-utils/router';
import { PET_ID } from '../../test-utils/vet-fixtures';
import { FileGallery } from './FileGallery';

const APPOINTMENT_ID = 'a0000000-0000-4000-8000-000000000001';

function stored(id: string, over: Partial<FileResponse> = {}): FileResponse {
  return {
    id,
    petId: PET_ID,
    appointmentId: null,
    clinicId: vetUser.clinicId ?? '',
    title: 'Thorax',
    filename: 'thorax.dcm',
    contentType: 'application/dicom',
    kind: 'dicom',
    sizeBytes: 2048,
    hasPreview: true,
    uploadedByUserId: vetUser.id,
    uploadedByRole: 'vet',
    createdAt: '2026-10-20T10:00:00.000Z',
    dicom: { modality: 'DX', bodyPart: 'CHEST', studyDate: '2026-10-20' },
    ...over,
  };
}

const png = () =>
  HttpResponse.arrayBuffer(new Uint8Array([137, 80, 78, 71]).buffer, {
    headers: { 'Content-Type': 'image/png' },
  });

describe('FileGallery', { timeout: 20_000 }, () => {
  let files: FileResponse[];
  let uploads: string[];
  let deleted: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:file');
    URL.revokeObjectURL = vi.fn();
    setSession('tok', vetUser);
    files = [
      stored('f0000000-0000-4000-8000-000000000001'),
      stored('f0000000-0000-4000-8000-000000000002', {
        title: 'Referral letter',
        filename: 'referral.pdf',
        contentType: 'application/pdf',
        kind: 'pdf',
        hasPreview: false,
        dicom: null,
        uploadedByUserId: 'someone-else',
      }),
    ];
    uploads = [];
    deleted = [];
    server.use(
      http.get('/api/documents/pets/:petId/files', () => HttpResponse.json(files)),
      http.get('/api/documents/appointments/:id/files', () => HttpResponse.json(files.slice(0, 1))),
      http.get('/api/documents/files/:id/thumbnail', png),
      http.get('/api/documents/files/:id/preview', png),
      http.get('/api/documents/files/:id/content', () =>
        HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF').buffer, {
          headers: { 'Content-Type': 'application/pdf' },
        }),
      ),
      http.post('/api/documents/pets/:petId/files', ({ request }) => {
        uploads.push(new URL(request.url).pathname);
        if (uploads.length > 1)
          return HttpResponse.json(
            { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Not an image' } },
            { status: 415 },
          );
        const created = stored('f0000000-0000-4000-8000-000000000003', {
          title: 'Paw photo',
          kind: 'image',
          dicom: null,
        });
        files = [created, ...files];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.delete('/api/documents/files/:id', ({ params }) => {
        deleted.push(String(params['id']));
        files = files.filter((file) => file.id !== params['id']);
        return new HttpResponse(null, { status: 204 });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('shows thumbnails and DICOM details, opens an image with zoom and a PDF inline', async () => {
    const { user } = renderRoute(<FileGallery scope={{ petId: PET_ID }} canDelete={() => true} />);
    const tiles = await screen.findAllByTestId('file-tile');
    expect(tiles[0]).toHaveTextContent('DX · CHEST');
    await waitFor(() => expect(tiles[0]!.querySelector('img')).toHaveAttribute('src', 'blob:file'));
    expect(tiles[1]!.querySelector('img')).toBeNull();
    await user.click(within(tiles[0]!).getByTestId('file-open'));
    const viewer = await screen.findByTestId('file-viewer');
    expect(within(viewer).getByText('DX · CHEST · 2026-10-20')).toBeInTheDocument();
    expect(await within(viewer).findByRole('img', { name: 'Thorax' })).toBeInTheDocument();
    await user.click(within(viewer).getByTestId('zoom-in'));
    expect(within(viewer).getByTestId('viewer-download')).toHaveAttribute('download', 'thorax.dcm');
    await user.click(within(viewer).getByTestId('viewer-close'));
    await waitFor(() => expect(screen.queryByTestId('file-viewer')).not.toBeInTheDocument());
    await user.click(within(tiles[1]!).getByTestId('file-open'));
    await waitFor(() => expect(document.querySelector('iframe[title="Referral letter"]')).not.toBeNull());
  });

  it('uploads files for an appointment, refuses big ones locally and shows server refusals', async () => {
    const { user } = renderRoute(
      <FileGallery
        scope={{ petId: PET_ID, appointmentId: APPOINTMENT_ID }}
        canDelete={() => false}
        testId="visit-files"
      />,
    );
    expect(await screen.findAllByTestId('file-tile')).toHaveLength(1);
    expect(screen.queryByTestId('file-delete')).not.toBeInTheDocument();
    const big = new File(['x'], 'huge.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });
    await user.upload(screen.getByTestId('file-input'), [
      big,
      new File(['ok'], 'paw.png', { type: 'image/png' }),
    ]);
    expect(await screen.findByTestId('upload-error')).toHaveTextContent('huge.png is larger than 25 MB.');
    await waitFor(() => expect(uploads).toHaveLength(1));
    expect(uploads[0]).toBe(`/api/documents/pets/${PET_ID}/files`);
    await user.upload(screen.getByTestId('file-input'), new File(['x'], 'bad.png', { type: 'image/png' }));
    await waitFor(() =>
      expect(screen.getByTestId('upload-error')).toHaveTextContent('bad.png: Not an image'),
    );
  });

  it('deletes after confirming, shows empty and failed states', async () => {
    const { user } = renderRoute(
      <FileGallery scope={{ petId: PET_ID }} canDelete={(file) => file.kind === 'pdf'} />,
    );
    const tiles = await screen.findAllByTestId('file-tile');
    expect(within(tiles[0]!).queryByTestId('file-delete')).not.toBeInTheDocument();
    await user.click(within(tiles[1]!).getByTestId('file-delete'));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getAllByTestId('file-tile')).toHaveLength(1));
    expect(deleted).toEqual(['f0000000-0000-4000-8000-000000000002']);
    cleanup();
    files = [];
    renderRoute(<FileGallery scope={{ petId: PET_ID }} canDelete={() => true} />);
    expect(await screen.findByTestId('files-empty')).toBeInTheDocument();
    cleanup();
    server.use(
      http.get('/api/documents/pets/:petId/files', () =>
        HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 }),
      ),
    );
    renderRoute(<FileGallery scope={{ petId: PET_ID }} canDelete={() => true} />);
    expect(await screen.findByText('Files could not be loaded.')).toBeInTheDocument();
  });

  it('offers a retry when a file cannot be opened', async () => {
    server.use(
      http.get('/api/documents/files/:id/preview', () =>
        HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 }),
      ),
    );
    const { user } = renderRoute(<FileGallery scope={{ petId: PET_ID }} canDelete={() => true} />);
    const tiles = await screen.findAllByTestId('file-tile');
    await user.click(within(tiles[0]!).getByTestId('file-open'));
    expect(await screen.findByText('This file could not be opened.')).toBeInTheDocument();
    server.use(http.get('/api/documents/files/:id/preview', png));
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('img', { name: 'Thorax' })).toBeInTheDocument();
  });
});
