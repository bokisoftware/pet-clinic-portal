import './PasswordField.css';
import { useId, useState } from 'react';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import HideIcon from '@mui/icons-material/VisibilityOffOutlined';
import ShowIcon from '@mui/icons-material/VisibilityOutlined';
import { useController, type FieldValues } from 'react-hook-form';
import { NEW_PASSWORD_HINT, NO_RELATED } from './PasswordField.constants';
import { usePasswordVerdict } from './PasswordField.hooks';
import type { Props } from './PasswordField.types';
import { StrengthMeter } from './StrengthMeter';

export function PasswordField<TValues extends FieldValues>({
  control,
  name,
  label,
  testId,
  autoComplete,
  related = NO_RELATED,
}: Props<TValues>) {
  const { field, fieldState } = useController({ control, name });
  const [shown, setShown] = useState(false);
  const meterId = useId();
  const fresh = autoComplete === 'new-password';
  const value = typeof field.value === 'string' ? field.value : '';
  const verdict = usePasswordVerdict(fresh ? value : '', related);
  const hint = fresh && !verdict ? NEW_PASSWORD_HINT : undefined;

  return (
    <div className="password-field">
      <TextField
        {...field}
        label={label}
        fullWidth
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        error={fieldState.invalid}
        helperText={fieldState.error?.message ?? hint}
        slotProps={{
          htmlInput: { 'data-testid': testId, 'aria-describedby': verdict ? meterId : undefined },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  edge="end"
                  aria-label={shown ? 'Hide the password' : 'Show the password'}
                  aria-pressed={shown}
                  onClick={() => setShown((was) => !was)}
                  data-testid={`${testId}-toggle`}
                >
                  {shown ? <HideIcon /> : <ShowIcon />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      {verdict && <StrengthMeter id={meterId} verdict={verdict} testId={`${testId}-strength`} />}
    </div>
  );
}
