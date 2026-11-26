import { useUploadsAllowed } from '../../../lib/useUploadsAllowed';
import './FileGallery.css';
import { QueryView } from '../../ui/QueryView';
import { useRef, useState, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import UploadIcon from '@mui/icons-material/UploadFileOutlined';
import { useMutation } from '@tanstack/react-query';
import type { FileResponse } from '../../../api/generated';
import { deleteFileMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { FileTile } from './FileTile';
import { FileViewerDialog } from '../FileViewerDialog';
import type { Props } from './FileGallery.types';
import { ACCEPTED_FILES } from './FileGallery.constants';
import { dicomSubtitle } from './FileGallery.helpers';
import { useFileViewer, useScopeFiles, useUploads } from './FileGallery.hooks';

export function FileGallery({ scope, title = 'Files', canDelete, testId = 'file-gallery' }: Props) {
  const uploadsAllowed = useUploadsAllowed();
  const files = useScopeFiles(scope);
  const uploads = useUploads(scope);
  const { viewer, viewing, content } = useFileViewer();
  const remove = useMutation(deleteFileMutation());
  const input = useRef<HTMLInputElement | null>(null);
  const [deleting, setDeleting] = useState<FileResponse | null>(null);

  function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = '';
    void uploads.uploadAll(chosen);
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
        {uploadsAllowed && (
          <Button
            variant="outlined"
            startIcon={<UploadIcon />}
            onClick={() => input.current?.click()}
            disabled={uploads.pending}
            data-testid="upload-file-button"
          >
            Upload
          </Button>
        )}
        <Box
          component="input"
          ref={input}
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="file-input"
          aria-label="Files to upload"
          onChange={onChoose}
          data-testid="file-input"
        />
      </Stack>
      {uploads.pending && <LinearProgress className="progress" data-testid="upload-progress" />}
      {uploads.errors.length > 0 && (
        <Alert severity="error" onClose={uploads.clearErrors} data-testid="upload-error">
          {uploads.errors.join(' ')}
        </Alert>
      )}
      <QueryView
        query={files}
        loading="Loading files"
        error="Files could not be loaded."
        isEmpty={(stored) => stored.length === 0}
        empty={<EmptyState message="No files yet" testId="files-empty" />}
      >
        {(stored) => (
          <Box className="grid">
            {stored.map((file) => (
              <FileTile
                key={file.id}
                file={file}
                onOpen={() => viewer.show(file)}
                onDelete={canDelete(file) ? () => setDeleting(file) : undefined}
              />
            ))}
          </Box>
        )}
      </QueryView>
      <FileViewerDialog
        key={viewer.key}
        open={viewer.open}
        title={viewing?.title ?? ''}
        subtitle={viewing ? dicomSubtitle(viewing) : undefined}
        kind={viewing?.kind === 'pdf' ? 'pdf' : 'image'}
        content={content}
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
