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
import { CardFields } from './CardFields';
import valid from 'card-validator';
import * as z from 'zod';

const EMPTY_CARD: CardValues = { name: '', number: '', expiry: '', cvc: '' };

const TEST_CARD: CardValues = {
  name: 'Test Card',
  number: '4242 4242 4242 4242',
  expiry: '12/34',
  cvc: '123',
};

const CARD_FORM = z
  .object({
    name: z.string().trim().min(1),
    number: z.string().refine((value) => valid.number(value).isValid, 'Check the card number'),
    expiry: z.string().refine((value) => valid.expirationDate(value).isValid, 'Use MM/YY, in the future'),
    cvc: z.string(),
  })
  .refine((card) => valid.cvv(card.cvc, valid.number(card.number).card?.code.size ?? 3).isValid, {
    path: ['cvc'],
    message: 'Check the security code',
  });

export function formatCardNumber(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 19);
  const gaps = valid.number(digits).card?.gaps ?? [4, 8, 12];
  let out = '';
  for (const [index, digit] of [...digits].entries()) out += gaps.includes(index) ? ` ${digit}` : digit;
  return out;
}

export function formatExpiry(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function cardBrand(number: string): string | null {
  return valid.number(number).card?.niceType ?? null;
}

export type CardValues = { name: string; number: string; expiry: string; cvc: string };

export type Props = {
  amount: string;
  busy: boolean;
  error: unknown;
  onPay: (card: CardValues) => void;
};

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
