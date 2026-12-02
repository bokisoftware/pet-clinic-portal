import { PickerField } from '../../../../components/ui/PickerField';
import './RecordTextField.css';
import { Controller } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import type { RecordControl, TextFieldName } from '../RecordFormDialog';

export type Props = {
  control: RecordControl;
  name: TextFieldName;
  label: string;
  testId: string;
  type?: 'text' | 'number' | 'date' | 'datetime-local';
  step?: string;
  min?: string;
};

export function RecordTextField({ control, name, label, testId, type = 'text', step, min }: Props) {
  const shrink = type !== 'text';
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) =>
        type === 'date' || type === 'datetime-local' ? (
          <PickerField
            kind={type === 'date' ? 'date' : 'datetime'}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={field.onChange}
            label={label}
            testId={testId}
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            min={typeof min === 'string' ? min : undefined}
          />
        ) : (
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
        )
      }
    />
  );
}
