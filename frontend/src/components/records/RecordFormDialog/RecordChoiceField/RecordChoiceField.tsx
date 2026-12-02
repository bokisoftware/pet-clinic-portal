import './RecordChoiceField.css';
import { Controller } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import type { ChoiceField, ChoiceOption, RecordControl } from '../RecordFormDialog';

export type Props = {
  control: RecordControl;
  name: ChoiceField;
  label: string;
  testId: string;
  options: readonly ChoiceOption[];
};

export function RecordChoiceField({ control, name, label, testId, options }: Props) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          className="record-choice-field"
          select
          label={label}
          fullWidth
          slotProps={{
            select: { native: true },
            inputLabel: { shrink: true },
            htmlInput: { 'data-testid': testId },
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </TextField>
      )}
    />
  );
}
