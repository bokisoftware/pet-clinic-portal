import './FileGallery.css';
import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import UploadIcon from '@mui/icons-material/UploadFileOutlined';
import { ApiError } from '../../api/client';
import { ACCEPTED_FILES, MAX_FILE_BYTES, type StoredFile } from '../../api/documents';
import {
  fileContentUrl,
  useDeleteFile,
  useFiles,
  useUploadFile,
  type FileScope,
} from '../../api/hooks/useDocuments';
import { documentsApi } from '../../api/documents';
import { unwrap } from '../../api/client';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { FileTile } from '../FileTile';
import { FileViewerDialog } from '../FileViewerDialog';
import { LoadingState } from '../LoadingState';

type Props = {
  scope: FileScope;
  title?: string | undefined;
  canDelete: (file: StoredFile) => boolean;
  testId?: string | undefined;
};

async function previewUrl(file: StoredFile): Promise<string> {
  if (!file.hasPreview) return fileContentUrl(file.id);
  const blob = unwrap(
    await documentsApi.GET('/api/documents/files/{file_id}/preview', {
      params: { path: { file_id: file.id } },
      parseAs: 'blob',
    }),
  );
  return URL.createObjectURL(blob);
}

export function FileGallery({ scope, title = 'Files', canDelete, testId = 'file-gallery' }: Props) {
  const files = useFiles(scope);
  const upload = useUploadFile(scope);
  const remove = useDeleteFile();
  const input = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [viewing, setViewing] = useState<StoredFile | null>(null);
  const [deleting, setDeleting] = useState<StoredFile | null>(null);
  const loadViewing = useCallback(
    () =>
      viewing
        ? viewing.kind === 'pdf'
          ? fileContentUrl(viewing.id)
          : previewUrl(viewing)
        : Promise.reject(new Error('none')),
    [viewing],
  );

  async function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = '';
    const problems: string[] = [];
    setErrors([]);
    for (const file of chosen) {
      if (file.size > MAX_FILE_BYTES) {
        problems.push(`${file.name} is larger than 25 MB.`);
        continue;
      }
      try {
        await upload.mutateAsync({ file });
      } catch (err) {
        problems.push(
          err instanceof ApiError ? `${file.name}: ${err.message}` : `${file.name} could not be uploaded.`,
        );
      }
    }
    setErrors(problems);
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
              onOpen={() => setViewing(file)}
              onDelete={canDelete(file) ? () => setDeleting(file) : undefined}
            />
          ))}
        </Box>
      )}
      <FileViewerDialog
        open={viewing !== null}
        title={viewing?.title ?? ''}
        subtitle={
          viewing?.dicom
            ? [viewing.dicom.modality, viewing.dicom.bodyPart, viewing.dicom.studyDate]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        kind={viewing?.kind === 'pdf' ? 'pdf' : 'image'}
        load={loadViewing}
        filename={viewing?.filename ?? 'file'}
        onClose={() => setViewing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.title ?? ''}?`}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id);
          setDeleting(null);
        }}
        onClose={() => setDeleting(null)}
      />
    </Paper>
  );
}
