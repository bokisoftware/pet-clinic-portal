import './UploadSheet.css';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { useQueryClient } from '@tanstack/react-query';
import { usePhone } from '../../../lib/usePhone';
import { UploadBody } from './UploadBody';
import type { Props } from './UploadSheet.types';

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
