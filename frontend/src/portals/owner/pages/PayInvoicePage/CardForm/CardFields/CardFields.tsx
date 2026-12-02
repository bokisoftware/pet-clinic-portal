import './CardFields.css';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import CardIcon from '@mui/icons-material/CreditCardOutlined';
import { Controller, useWatch } from 'react-hook-form';
import { cardBrand, formatCardNumber, formatExpiry } from '../CardForm';
import type { Control } from 'react-hook-form';
import type { CardValues } from '../CardForm';

export type Props = { control: Control<CardValues> };

export function CardFields({ control }: Props) {
  const number = useWatch({ control, name: 'number' });
  const hint = (message: string | undefined) => message ?? ' ';
  return (
    <div className="card-fields">
      <Controller
        name="number"
        control={control}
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
          control={control}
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
          control={control}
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
        control={control}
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
    </div>
  );
}
