import './FormTextField.css';
import TextField from '@mui/material/TextField';
import { Controller, type FieldValues } from 'react-hook-form';
import type { Props } from './FormTextField.types';

export function FormTextField<TValues extends FieldValues>({
  control,
  name,
  label,
  testId,
  type,
  autoComplete,
}: Props<TValues>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          className="form-text-field"
          label={label}
          fullWidth
          type={type}
          autoComplete={autoComplete}
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { 'data-testid': testId } }}
        />
      )}
    />
  );
}
