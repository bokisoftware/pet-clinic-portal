import './PayDialog.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/LockOutlined';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { errorMessage } from '../../../../../api/problems';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { CARD_FORM, EMPTY_CARD } from './PayDialog.constants';
import { cardBrand, formatCardNumber, formatExpiry } from './PayDialog.helpers';
import type { CardValues, Props } from './PayDialog.types';

export function PayDialog({ open, amount, invoiceNumber, busy, error, onPay, onClose }: Props) {
  const form = useForm<CardValues>({ defaultValues: EMPTY_CARD, resolver: bodyResolver(CARD_FORM) });
  const number = useWatch({ control: form.control, name: 'number' });
  const problem = error ? errorMessage(error, 'The payment did not go through.') : null;

  return (
    <Dialog
      className="pay-dialog"
      open={open}
      onClose={busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      data-testid="pay-dialog"
    >
      <DialogTitle className="title">
        <span>Pay invoice {invoiceNumber}</span>
        <span className="amount" data-testid="pay-amount">
          {amount}
        </span>
      </DialogTitle>
      <DialogContent>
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
                helperText={fieldState.error?.message}
                slotProps={{
                  htmlInput: {
                    inputMode: 'numeric',
                    autoComplete: 'cc-number',
                    'data-testid': 'card-number-input',
                  },
                  input: {
                    endAdornment: cardBrand(number) && (
                      <InputAdornment position="end">{cardBrand(number)}</InputAdornment>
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
                  helperText={fieldState.error?.message}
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
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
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
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { autoComplete: 'cc-name', 'data-testid': 'card-name-input' } }}
              />
            )}
          />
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
            startIcon={<LockIcon />}
            disabled={busy}
            data-testid="confirm-pay-button"
          >
            {busy ? 'Paying' : `Pay ${amount}`}
          </Button>
          <Button onClick={onClose} disabled={busy} fullWidth data-testid="cancel-button">
            Cancel
          </Button>
          <Typography variant="caption" className="note" data-testid="pay-test-note">
            Test mode: no card is charged. Use 4242 4242 4242 4242, any future date and any code.
          </Typography>
        </form>
      </DialogContent>
    </Dialog>
  );
}
