import './PickerField.css';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { TimeField } from '@mui/x-date-pickers/TimeField';
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const FORMAT: Record<PickerKind, string> = {
  date: 'YYYY-MM-DD',
  time: 'HH:mm',
  datetime: 'YYYY-MM-DDTHH:mm',
};

function fromText(kind: PickerKind, text: string | undefined): Dayjs | null {
  if (!text) return null;
  const parsed = dayjs(text, FORMAT[kind], true);
  return parsed.isValid() ? parsed : null;
}

export function toText(kind: PickerKind, value: Dayjs | null): string | null {
  if (value === null) return '';
  return value.isValid() ? value.format(FORMAT[kind]) : null;
}

export type PickerKind = 'date' | 'time' | 'datetime';

export type Props = {
  kind: PickerKind;
  value: string;
  onChange: (value: string) => void;
  label?: string | undefined;
  ariaLabel?: string | undefined;
  testId?: string | undefined;
  error?: boolean | undefined;
  helperText?: string | undefined;
  size?: 'small' | 'medium' | undefined;
  fullWidth?: boolean | undefined;
  disabled?: boolean | undefined;
  min?: string | undefined;
  max?: string | undefined;
};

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
