import './PayDialog.css'
import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { ApiError } from '../../../../../api/client'

type Props = { open: boolean; amount: string; busy: boolean; onPay: () => Promise<void>; onClose: () => void }

export function PayDialog({ open, amount, busy, onPay, onClose }: Props) {
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) setError(null)
  }, [open])

  async function pay() {
    setError(null)
    try {
      await onPay()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'The payment did not go through.')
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
      <DialogTitle>Pay {amount} by card?</DialogTitle>
      {error && (
        <DialogContent>
          <Alert severity="error" data-testid="pay-error">
            {error}
          </Alert>
        </DialogContent>
      )}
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
          {busy ? 'Paying' : `Pay ${amount}`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
