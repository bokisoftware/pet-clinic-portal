import './FileTile.css';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import PdfIcon from '@mui/icons-material/PictureAsPdfOutlined';
import ScanIcon from '@mui/icons-material/SettingsOverscanOutlined';
import type { FileResponse } from '../../api/generated/documents';
import { formatDate } from '../../lib/format';
import { useQuery } from '@tanstack/react-query';
import { getFileThumbnailOptions } from '../../api/generated/documents/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../api/queryClient';
import { toObjectUrl } from '../../lib/objectUrl';

type Props = {
  file: FileResponse;
  onOpen: () => void;
  onDelete?: (() => void) | undefined;
};

const KIND_LABEL = { image: 'Photo', pdf: 'PDF', dicom: 'DICOM' } as const;

function describe(file: FileResponse): string {
  const dicom = file.dicom ? [file.dicom.modality, file.dicom.bodyPart].filter(Boolean).join(' · ') : '';
  return dicom || KIND_LABEL[file.kind];
}

export function FileTile({ file, onOpen, onDelete }: Props) {
  const thumbnail = useQuery({
    ...getFileThumbnailOptions({ path: { file_id: file.id } }),
    enabled: file.hasPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
    select: toObjectUrl,
  });
  return (
    <Stack className="file-tile" data-testid="file-tile" data-kind={file.kind}>
      <ButtonBase
        className="thumb"
        onClick={onOpen}
        aria-label={`Open ${file.title}`}
        data-testid="file-open"
      >
        {thumbnail.data ? (
          <Box component="img" src={thumbnail.data} alt="" className="image" />
        ) : (
          <Box className="placeholder">{file.kind === 'pdf' ? <PdfIcon /> : <ScanIcon />}</Box>
        )}
        {file.kind === 'dicom' && (
          <Typography component="span" variant="caption" className="badge">
            DICOM
          </Typography>
        )}
      </ButtonBase>
      <Stack direction="row" className="meta">
        <Stack className="text">
          <Typography variant="body2" className="title" noWrap title={file.title}>
            {file.title}
          </Typography>
          <Typography variant="caption" className="muted" noWrap>
            {describe(file)} · {formatDate(file.createdAt)}
          </Typography>
        </Stack>
        {onDelete && (
          <Tooltip title="Delete">
            <IconButton
              size="small"
              aria-label={`Delete ${file.title}`}
              onClick={onDelete}
              data-testid="file-delete"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
    </Stack>
  );
}
