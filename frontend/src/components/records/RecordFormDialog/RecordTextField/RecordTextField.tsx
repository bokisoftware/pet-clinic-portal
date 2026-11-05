import './RecordTextField.css';
import { Controller } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import type { Props } from './RecordTextField.types';

export function RecordTextField({ control, name, label, testId, type = 'text', step, min }: Props) {
  const shrink = type !== 'text';
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          className="record-text-field"
          type={type}
          label={label}
          fullWidth
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{
            inputLabel: shrink ? { shrink } : {},
            htmlInput: { 'data-testid': testId, ...(step ? { step } : {}), ...(min ? { min } : {}) },
          }}
        />
      )}
    />
  );
}
