import type { ClientOption, NewClientOption } from './PatientFormDialog.types';
import type { FieldValues, UseFormReturn, Path } from 'react-hook-form';
import { errorMessage, fieldErrorsOf } from '../../../../api/problems';

export function isNew(option: ClientOption | null): option is NewClientOption {
  return option !== null && 'newClient' in option;
}

function placedErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown) {
  const values = form.getValues();
  return fieldErrorsOf(err).filter((d) => d.path in values);
}

export function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): void {
  for (const d of placedErrors(form, err)) form.setError(d.path as Path<T>, { message: d.message });
}

export function unplacedMessage<T extends FieldValues>(
  err: unknown,
  form: UseFormReturn<T>,
  fallback: string,
): string | undefined {
  if (!err || placedErrors(form, err).length > 0) return undefined;
  return errorMessage(err, fallback);
}
