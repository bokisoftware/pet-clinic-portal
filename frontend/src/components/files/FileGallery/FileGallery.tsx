import './FileGallery.css';
import { useRef, useState, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import UploadIcon from '@mui/icons-material/UploadFileOutlined';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isProblem } from '../../../api/problems';
import type { FileResponse } from '../../../api/generated';
import {
  deleteFileMutation,
  getFileContentOptions,
  getFilePreviewOptions,
  listAppointmentFilesOptions,
  listPetFilesOptions,
  uploadFileMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { FileTile } from './FileTile';
import { FileViewerDialog } from '../FileViewerDialog';
import { LoadingState } from '../../ui/LoadingState';
import type { Props } from './FileGallery.types';
import { ACCEPTED_FILES } from './FileGallery.constants';
import { dicomSubtitle } from './FileGallery.helpers';
import { MANUAL_REFRESH } from '../../../api/queryClient';
import { useSheetFor } from '../../../lib/useSheet';

export function FileGallery({ scope, title = 'Files', canDelete, testId = 'file-gallery' }: Props) {
  const petFiles = useQuery({
    ...listPetFilesOptions({ path: { pet_id: scope.petId } }),
    enabled: !scope.appointmentId,
  });
  const visitFiles = useQuery({
    ...listAppointmentFilesOptions({ path: { appointment_id: scope.appointmentId ?? '' } }),
    enabled: Boolean(scope.appointmentId),
  });
  const files = scope.appointmentId ? visitFiles : petFiles;
  const upload = useMutation(uploadFileMutation());
  const remove = useMutation(deleteFileMutation());
  const input = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const viewer = useSheetFor<FileResponse>();
  const viewing = viewer.value;
  const fileId = { path: { file_id: viewing?.id ?? '' } };
  const usesPreview = viewing !== null && viewing.kind !== 'pdf' && viewing.hasPreview;
  const preview = useQuery({
    ...getFilePreviewOptions(fileId),
    enabled: viewer.open && usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const original = useQuery({
    ...getFileContentOptions(fileId),
    enabled: viewer.open && viewing !== null && !usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const [deleting, setDeleting] = useState<FileResponse | null>(null);

  async function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = '';
    const problems: string[] = [];
    setErrors([]);
    for (const file of chosen) {
      try {
        await upload.mutateAsync({
          path: { pet_id: scope.petId },
          body: scope.appointmentId ? { file, appointment_id: scope.appointmentId } : { file },
        });
      } catch (err) {
        problems.push(isProblem(err) ? `${file.name}: ${err.detail}` : `${file.name} could not be uploaded.`);
      }
    }
    setErrors(problems);
  }

  function closeDelete() {
    setDeleting(null);
    remove.reset();
  }

  return (
    <Paper variant="outlined" component="section" className="file-gallery" data-testid={testId}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        <Button
          variant="outlined"
          startIcon={<UploadIcon />}
          onClick={() => input.current?.click()}
          disabled={upload.isPending}
          data-testid="upload-file-button"
        >
          Upload
        </Button>
        <Box
          component="input"
          ref={input}
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="file-input"
          aria-label="Files to upload"
          onChange={(event: ChangeEvent<HTMLInputElement>) => void onChoose(event)}
          data-testid="file-input"
        />
      </Stack>
      {upload.isPending && <LinearProgress className="progress" data-testid="upload-progress" />}
      {errors.length > 0 && (
        <Alert severity="error" onClose={() => setErrors([])} data-testid="upload-error">
          {errors.join(' ')}
        </Alert>
      )}
      {files.isPending && <LoadingState label="Loading files" />}
      {files.isError && (
        <ErrorState message="Files could not be loaded." onRetry={() => void files.refetch()} />
      )}
      {files.isSuccess && files.data.length === 0 && (
        <EmptyState message="No files yet" testId="files-empty" />
      )}
      {files.isSuccess && files.data.length > 0 && (
        <Box className="grid">
          {files.data.map((file) => (
            <FileTile
              key={file.id}
              file={file}
              onOpen={() => viewer.show(file)}
              onDelete={canDelete(file) ? () => setDeleting(file) : undefined}
            />
          ))}
        </Box>
      )}
      <FileViewerDialog
        key={viewer.key}
        open={viewer.open}
        title={viewing?.title ?? ''}
        subtitle={viewing ? dicomSubtitle(viewing) : undefined}
        kind={viewing?.kind === 'pdf' ? 'pdf' : 'image'}
        content={usesPreview ? preview : original}
        filename={viewing?.filename ?? 'file'}
        onClose={viewer.hide}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.title ?? ''}?`}
        confirmLabel="Delete"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => {
          if (deleting) remove.mutate({ path: { file_id: deleting.id } }, { onSuccess: closeDelete });
        }}
        onClose={closeDelete}
      />
    </Paper>
  );
}
