import './ConfirmDialog.css';
import { useEffect, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import { errorMessage } from '../../api/client';

type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  busy?: boolean;
  tone?: 'error' | 'primary';
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  busy = false,
  tone = 'error',
  onConfirm,
  onClose,
}: Props) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function confirm() {
    setError(null);
    try {
      await onConfirm();
    } catch (failure) {
      setError(errorMessage(failure, 'That did not work. Try again.'));
    }
  }

  return (
    <Dialog
      className="confirm-dialog"
      open={open}
      onClose={busy ? undefined : onClose}
      data-testid="confirm-dialog"
    >
      <DialogTitle>{title}</DialogTitle>
      {(message || error) && (
        <DialogContent className="content">
          {message && <DialogContentText>{message}</DialogContentText>}
          {error && (
            <Alert severity="error" data-testid="confirm-error">
              {error}
            </Alert>
          )}
        </DialogContent>
      )}
      <DialogActions>
        <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
          Cancel
        </Button>
        <Button
          onClick={() => void confirm()}
          color={tone}
          variant="contained"
          disabled={busy}
          data-testid="confirm-button"
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
