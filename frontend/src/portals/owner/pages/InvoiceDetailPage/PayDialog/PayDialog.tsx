import './PayDialog.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/LockOutlined';
import { useForm } from 'react-hook-form';
import { errorMessage } from '../../../../../api/problems';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { CARD_FORM, EMPTY_CARD, TEST_CARD } from './PayDialog.constants';
import { CardFields } from './CardFields';
import type { CardValues, Props } from './PayDialog.types';

export function PayDialog({ open, amount, busy, error, onPay, onClose }: Props) {
  const form = useForm<CardValues>({
    defaultValues: EMPTY_CARD,
    mode: 'onTouched',
    resolver: bodyResolver(CARD_FORM),
  });
  const problem = error ? errorMessage(error, 'The payment did not go through.') : null;

  if (!open) return null;

  return (
    <Paper
      variant="outlined"
      component="section"
      className="pay-dialog"
      data-testid="pay-dialog"
      aria-label="Payment"
    >
      <div className="head">
        <Typography variant="h6" component="h2">
          Card payment
        </Typography>
        <Typography className="amount" data-testid="pay-amount">
          {amount}
        </Typography>
      </div>
      <Alert
        severity="info"
        className="test"
        data-testid="pay-test-note"
        action={
          <Button
            size="small"
            color="inherit"
            onClick={() => form.reset(TEST_CARD, { keepDefaultValues: true })}
            data-testid="use-test-card-button"
          >
            Use test card
          </Button>
        }
      >
        Test mode. No card is charged.
      </Alert>
      <div className="body">
        <form className="form" onSubmit={form.handleSubmit(() => onPay())} noValidate>
          <CardFields control={form.control} />
          {problem && (
            <Alert severity="error" data-testid="pay-error">
              {problem}
            </Alert>
          )}
          <div className="actions">
            <Button onClick={onClose} disabled={busy} data-testid="cancel-button">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={<LockIcon />}
              disabled={busy}
              data-testid="confirm-pay-button"
            >
              {busy ? 'Paying' : `Pay ${amount}`}
            </Button>
          </div>
        </form>
      </div>
    </Paper>
  );
}
