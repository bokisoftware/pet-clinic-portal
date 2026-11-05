import type { FieldValues } from 'react-hook-form';

export type FieldOf<TValues extends FieldValues> = (
  path: readonly PropertyKey[],
  values: TValues,
) => string | undefined;
