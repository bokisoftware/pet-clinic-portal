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
