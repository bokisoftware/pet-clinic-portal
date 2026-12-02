import './FileViewerDialog.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/DownloadOutlined';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { cssVars } from '../../../lib/cssVars';
import { ErrorState } from '../../ui/ErrorState';
import { usePhone } from '../../../hooks/usePhone';
import { errorMessage } from '../../../api/problems';
import { useObjectUrl } from '../../../hooks/useObjectUrl';
import type { FileKind } from '../../../api/generated';

const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3];

const ACTUAL_SIZE_STEP = ZOOMS.indexOf(1);

type ViewerContent = {
  data: Blob | undefined;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
};

export type Props = {
  open: boolean;
  title: string;
  subtitle?: string | undefined;
  kind: Extract<FileKind, 'image' | 'pdf'>;
  content: ViewerContent;
  filename: string;
  onClose: () => void;
};

export function FileViewerDialog({ open, title, subtitle, kind, content, filename, onClose }: Props) {
  const phone = usePhone();
  const url = useObjectUrl(content.data);
  const [zoomStep, setZoomStep] = useState(ACTUAL_SIZE_STEP);
  const zoomRef = cssVars({ '--zoom': String(ZOOMS[zoomStep]) });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="lg"
      className="file-viewer-dialog"
      data-testid="file-viewer"
    >
      <Stack direction="row" className="bar">
        <Stack className="titles">
          <Typography variant="subtitle1" component="h2" noWrap>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" className="subtitle" noWrap>
              {subtitle}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" className="tools">
          {kind === 'image' && (
            <>
              <Tooltip title="Zoom out">
                <span>
                  <IconButton
                    aria-label="Zoom out"
                    disabled={zoomStep === 0}
                    onClick={() => setZoomStep((step) => step - 1)}
                  >
                    <ZoomOutIcon />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Zoom in">
                <span>
                  <IconButton
                    aria-label="Zoom in"
                    disabled={zoomStep === ZOOMS.length - 1}
                    onClick={() => setZoomStep((step) => step + 1)}
                    data-testid="zoom-in"
                  >
                    <ZoomInIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          )}
          <Button
            component="a"
            href={url ?? undefined}
            download={filename}
            disabled={!url}
            startIcon={<DownloadIcon />}
            data-testid="viewer-download"
          >
            Download
          </Button>
          <IconButton aria-label="Close" onClick={onClose} data-testid="viewer-close">
            <CloseIcon />
          </IconButton>
        </Stack>
      </Stack>
      <Box className="stage" ref={zoomRef}>
        {!url && !content.isError && <Skeleton variant="rectangular" className="loading" />}
        {content.isError && (
          <ErrorState
            message={errorMessage(content.error, 'This file could not be opened.')}
            onRetry={() => void content.refetch()}
          />
        )}
        {url && kind === 'image' && <Box component="img" src={url} alt={title} className="image" />}
        {url && kind === 'pdf' && <Box component="iframe" src={url} title={title} className="pdf" />}
      </Box>
    </Dialog>
  );
}
