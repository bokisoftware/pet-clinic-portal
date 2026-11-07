import type { Control, FieldValues, Path } from 'react-hook-form';

export type Props<TValues extends FieldValues> = {
  control: Control<TValues>;
  name: Path<TValues>;
  label: string;
  testId: string;
  type?: string | undefined;
  autoComplete?: string | undefined;
};
