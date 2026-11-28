import './CardForm.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/LockOutlined';
import { useForm } from 'react-hook-form';
import { errorMessage } from '../../../../../api/problems';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { CARD_FORM, EMPTY_CARD, TEST_CARD } from './CardForm.constants';
import { CardFields } from './CardFields';
import type { CardValues, Props } from './CardForm.types';

export function CardForm({ amount, busy, error, onPay }: Props) {
  const form = useForm<CardValues>({
    defaultValues: EMPTY_CARD,
    mode: 'onTouched',
    resolver: bodyResolver(CARD_FORM),
  });
  const problem = error ? errorMessage(error, 'The payment did not go through. Nothing was charged.') : null;

  return (
    <Paper variant="outlined" component="section" className="card-form" data-testid="card-form">
      <div className="head">
        <Typography variant="h6" component="h2">
          Card details
        </Typography>
        <Button
          size="small"
          disabled={busy}
          onClick={() => form.reset(TEST_CARD, { keepDefaultValues: true })}
          data-testid="use-test-card-button"
        >
          Use test card
        </Button>
      </div>
      <form className="form" onSubmit={form.handleSubmit((card) => onPay(card))} noValidate>
        <fieldset className="fields" disabled={busy}>
          <CardFields control={form.control} />
        </fieldset>
        {problem && (
          <Alert severity="error" data-testid="pay-error">
            {problem}
          </Alert>
        )}
        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={busy}
          startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <LockIcon />}
          data-testid="confirm-pay-button"
        >
          {busy ? 'Processing payment' : `Pay ${amount}`}
        </Button>
        <Typography variant="caption" className="note" data-testid="pay-test-note">
          Test mode. No card is charged.
        </Typography>
      </form>
    </Paper>
  );
}
