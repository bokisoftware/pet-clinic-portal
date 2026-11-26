import './PickerField.css';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { TimeField } from '@mui/x-date-pickers/TimeField';
import { fromText, toText } from './PickerField.helpers';
import type { Props } from './PickerField.types';

export function PickerField({
  kind,
  value,
  onChange,
  label,
  ariaLabel,
  testId,
  error = false,
  helperText,
  size = 'medium',
  fullWidth = false,
  disabled = false,
  min,
  max,
}: Props) {
  const shared = {
    value: fromText(kind, value),
    onChange: (next: Parameters<typeof toText>[1]) => {
      const text = toText(kind, next);
      if (text !== null) onChange(text);
    },
    disabled,
    enableAccessibleFieldDOMStructure: false as const,
    slotProps: {
      textField: {
        className: kind === 'time' ? 'picker-field time' : 'picker-field',
        size,
        fullWidth,
        error,
        helperText,
        hiddenLabel: label === undefined,
        inputProps: { 'data-testid': testId, 'aria-label': ariaLabel },
      },
    },
  };
  const limits = {
    ...(min ? { [kind === 'datetime' ? 'minDateTime' : 'minDate']: fromText(kind, min) } : {}),
    ...(max ? { [kind === 'datetime' ? 'maxDateTime' : 'maxDate']: fromText(kind, max) } : {}),
  };
  if (kind === 'time') return <TimeField {...shared} {...(label ? { label } : {})} ampm={false} />;
  if (kind === 'datetime')
    return <DateTimePicker {...shared} {...limits} {...(label ? { label } : {})} ampm={false} />;
  return <DatePicker {...shared} {...limits} {...(label ? { label } : {})} />;
}
