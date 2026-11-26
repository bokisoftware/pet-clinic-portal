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
import { formatDate } from '../../../../lib/format';
import { useQuery } from '@tanstack/react-query';
import { getFileThumbnailOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../api/queryClient';
import { useObjectUrl } from '../../../../lib/useObjectUrl';
import type { Props } from './FileTile.types';
import { describe } from './FileTile.helpers';

export function FileTile({ file, onOpen, onDelete }: Props) {
  const thumbnail = useQuery({
    ...getFileThumbnailOptions({ path: { file_id: file.id } }),
    enabled: file.hasPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const thumbnailUrl = useObjectUrl(thumbnail.data);
  return (
    <Stack className="file-tile" data-testid="file-tile" data-kind={file.kind}>
      <ButtonBase
        className="thumb"
        onClick={onOpen}
        aria-label={`Open ${file.title}`}
        data-testid="file-open"
      >
        {thumbnailUrl ? (
          <Box component="img" src={thumbnailUrl} alt="" className="image" />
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
              className="delete"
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
