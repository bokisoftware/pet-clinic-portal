import type { ClientOption, NewClientOption } from './PatientFormDialog.types';
import type { FieldValues, UseFormReturn, Path } from 'react-hook-form';
import { fieldErrorsOf } from '../../../../api/problems';

export function isNew(option: ClientOption | null): option is NewClientOption {
  return option !== null && 'newClient' in option;
}

export function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): boolean {
  const values = form.getValues();
  const details = fieldErrorsOf(err).filter((d) => d.path in values);
  for (const d of details) form.setError(d.path as Path<T>, { message: d.message });
  return details.length > 0;
}
