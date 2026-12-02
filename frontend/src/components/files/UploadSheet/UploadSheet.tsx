import './UploadSheet.css';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { useQueryClient } from '@tanstack/react-query';
import { usePhone } from '../../../hooks/usePhone';
import { UploadBody } from './UploadBody';

export const DEMO_REFUSAL: Record<UploadKind, string> = {
  image: "For security reasons we don't allow image uploads in demo mode.",
  file: "For security reasons we don't allow file uploads in demo mode.",
};

export const UPLOAD_FAILED = 'The upload failed. Try again.';

export type UploadKind = 'image' | 'file';

export type UploadTarget = {
  endpoint: string;
  method?: 'POST' | 'PUT';
  accept: string;
  maxBytes: number;
  maxFiles?: number;
  fields?: Record<string, string>;
  crop?: boolean;
  kind?: UploadKind;
};

export type Props = UploadTarget & {
  open: boolean;
  title: string;
  onClose: () => void;
  onDone?: () => void;
};

export type UppyHandlers = {
  demo: boolean;
  onRefused: () => void;
  onError: (message: string) => void;
};

export type UploadOutcome = { successful?: unknown[]; failed?: unknown[] };

export function UploadSheet({ open, title, onClose, onDone, ...target }: Props) {
  const phone = usePhone();
  const queryClient = useQueryClient();

  function finish() {
    void queryClient.invalidateQueries();
    onDone?.();
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      className="upload-sheet"
      data-testid="upload-sheet"
    >
      <DialogTitle className="title">
        {title}
        <IconButton aria-label="Close" onClick={onClose} data-testid="upload-close">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent className="content">{open && <UploadBody {...target} onDone={finish} />}</DialogContent>
    </Dialog>
  );
}
