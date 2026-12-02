import './PasswordField.css';
import { useId, useState } from 'react';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import HideIcon from '@mui/icons-material/VisibilityOffOutlined';
import ShowIcon from '@mui/icons-material/VisibilityOutlined';
import { useController, type FieldValues } from 'react-hook-form';
import { StrengthMeter } from './StrengthMeter';
import type { Control, FieldPath } from 'react-hook-form';
import type { PasswordVerdict } from '../../../lib/passwordStrength';
import { useEffect } from 'react';
import { judgePassword } from '../../../lib/passwordStrength';

export const STRENGTH_LABEL = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'] as const;

export const STRENGTH_TONE = ['error', 'error', 'warning', 'success', 'success'] as const;

const NO_RELATED: readonly string[] = [];

function usePasswordVerdict(password: string, related: readonly string[]): PasswordVerdict | null {
  const [verdict, setVerdict] = useState<Judged | null>(null);
  const key = related.join('\n');

  useEffect(() => {
    if (password === '') return;
    let current = true;
    void judgePassword(password, key.split('\n')).then((judged) => {
      if (current) setVerdict({ of: password, verdict: judged });
    });
    return () => {
      current = false;
    };
  }, [password, key]);

  return password !== '' && verdict?.of === password ? verdict.verdict : null;
}

export type Props<TValues extends FieldValues> = {
  control: Control<TValues>;
  name: FieldPath<TValues>;
  label: string;
  testId: string;
  autoComplete: 'new-password' | 'current-password';
  related?: readonly string[] | undefined;
};

type Judged = { of: string; verdict: PasswordVerdict };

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

  return (
    <div className="password-field">
      <TextField
        {...field}
        label={label}
        fullWidth
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        error={fieldState.invalid}
        helperText={fieldState.error?.message}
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
