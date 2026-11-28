import './PayDialog.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CardIcon from '@mui/icons-material/CreditCardOutlined';
import LockIcon from '@mui/icons-material/LockOutlined';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { errorMessage } from '../../../../../api/problems';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { CARD_FORM, EMPTY_CARD, TEST_CARD } from './PayDialog.constants';
import { cardBrand, formatCardNumber, formatExpiry } from './PayDialog.helpers';
import type { CardValues, Props } from './PayDialog.types';

export function PayDialog({ open, amount, busy, error, onPay, onClose }: Props) {
  const form = useForm<CardValues>({
    defaultValues: EMPTY_CARD,
    mode: 'onTouched',
    resolver: bodyResolver(CARD_FORM),
  });
  const number = useWatch({ control: form.control, name: 'number' });
  const problem = error ? errorMessage(error, 'The payment did not go through.') : null;

  if (!open) return null;
  const hint = (message: string | undefined) => message ?? ' ';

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
          <Controller
            name="number"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                onChange={(event) => field.onChange(formatCardNumber(event.target.value))}
                label="Card number"
                fullWidth
                error={fieldState.invalid}
                helperText={hint(fieldState.error?.message)}
                slotProps={{
                  htmlInput: {
                    inputMode: 'numeric',
                    autoComplete: 'cc-number',
                    'data-testid': 'card-number-input',
                  },
                  input: {
                    endAdornment: (
                      <InputAdornment position="end" className="brand">
                        {cardBrand(number) ?? <CardIcon fontSize="small" />}
                      </InputAdornment>
                    ),
                  },
                }}
              />
            )}
          />
          <div className="row">
            <Controller
              name="expiry"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  onChange={(event) => field.onChange(formatExpiry(event.target.value))}
                  label="Expiry"
                  placeholder="MM/YY"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={hint(fieldState.error?.message)}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'numeric',
                      autoComplete: 'cc-exp',
                      'data-testid': 'card-expiry-input',
                    },
                  }}
                />
              )}
            />
            <Controller
              name="cvc"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  onChange={(event) => field.onChange(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  label="Security code"
                  type="password"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={hint(fieldState.error?.message)}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'numeric',
                      autoComplete: 'cc-csc',
                      'data-testid': 'card-cvc-input',
                    },
                  }}
                />
              )}
            />
          </div>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Name on card"
                fullWidth
                error={fieldState.invalid}
                helperText={hint(fieldState.error?.message)}
                slotProps={{ htmlInput: { autoComplete: 'cc-name', 'data-testid': 'card-name-input' } }}
              />
            )}
          />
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
