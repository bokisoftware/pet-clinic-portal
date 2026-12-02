import './FileGallery.css';
import { QueryView } from '../../ui/QueryView';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
import { useFileViewer, useScopeFiles } from './FileGallery.hooks';
import { UploadSheet } from '../UploadSheet';

const ACCEPTED_FILES = 'image/jpeg,image/png,application/pdf,application/dicom,.dcm';

const FILE_MAX_BYTES = 25 * 1024 * 1024;

const FILES_AT_ONCE = 10;

function dicomSubtitle(file: FileResponse): string | undefined {
  if (!file.dicom) return undefined;
  return [file.dicom.modality, file.dicom.bodyPart, file.dicom.studyDate].filter(Boolean).join(' · ');
}

export type FileScope = { petId: string; appointmentId?: string | undefined };

export type Props = {
  scope: FileScope;
  title?: string | undefined;
  canDelete: (file: FileResponse) => boolean;
  testId?: string | undefined;
};

export function FileGallery({ scope, title = 'Files', canDelete, testId = 'file-gallery' }: Props) {
  const files = useScopeFiles(scope);
  const { viewer, viewing, content } = useFileViewer();
  const remove = useMutation(deleteFileMutation());
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<FileResponse | null>(null);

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
          onClick={() => setUploading(true)}
          data-testid="upload-file-button"
        >
          Upload
        </Button>
      </Stack>
      <UploadSheet
        open={uploading}
        title="Upload files"
        endpoint={`/api/documents/pets/${scope.petId}/files`}
        accept={ACCEPTED_FILES}
        maxBytes={FILE_MAX_BYTES}
        maxFiles={FILES_AT_ONCE}
        fields={scope.appointmentId ? { appointment_id: scope.appointmentId } : {}}
        kind="file"
        onClose={() => setUploading(false)}
      />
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
