import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import type { PasswordVerdict } from '../../../lib/passwordStrength.types';

export type Props<TValues extends FieldValues> = {
  control: Control<TValues>;
  name: FieldPath<TValues>;
  label: string;
  testId: string;
  autoComplete: 'new-password' | 'current-password';
  related?: readonly string[] | undefined;
};

export type Judged = { of: string; verdict: PasswordVerdict };
