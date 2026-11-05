import './ConfirmDialog.css';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import { errorMessage } from '../../../api/problems';
import type { Props } from './ConfirmDialog.types';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  busy = false,
  error = null,
  tone = 'error',
  onConfirm,
  onClose,
}: Props) {
  const problem = error ? errorMessage(error, 'That did not work. Try again.') : null;

  return (
    <Dialog
      className="confirm-dialog"
      open={open}
      onClose={busy ? undefined : onClose}
      data-testid="confirm-dialog"
    >
      <DialogTitle>{title}</DialogTitle>
      {(message || problem) && (
        <DialogContent className="content">
          {message && <DialogContentText>{message}</DialogContentText>}
          {problem && (
            <Alert severity="error" data-testid="confirm-error">
              {problem}
            </Alert>
          )}
        </DialogContent>
      )}
      <DialogActions>
        <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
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
