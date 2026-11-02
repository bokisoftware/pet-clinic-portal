import './PayDialog.css';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { errorMessage } from '../../../../../api/client';

type Props = {
  open: boolean;
  amount: string;
  busy: boolean;
  onPay: () => Promise<void>;
  onClose: () => void;
};

export function PayDialog({ open, amount, busy, onPay, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function pay() {
    setError(null);
    try {
      await onPay();
    } catch (failure) {
      setError(errorMessage(failure, 'The payment did not go through.'));
    }
  }

  return (
    <Dialog
      className="pay-dialog"
      open={open}
      onClose={busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      data-testid="pay-dialog"
    >
      <DialogTitle>Simulate paying {amount}?</DialogTitle>
      <DialogContent className="content">
        <Typography variant="body2" className="note" data-testid="pay-simulated-note">
          Payments are simulated. No card is asked for or charged; the invoice is only marked as paid.
        </Typography>
        {error && (
          <Alert severity="error" data-testid="pay-error">
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions className="actions">
        <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void pay()}
          disabled={busy}
          data-testid="confirm-pay-button"
        >
          {busy ? 'Paying' : `Simulate payment of ${amount}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
