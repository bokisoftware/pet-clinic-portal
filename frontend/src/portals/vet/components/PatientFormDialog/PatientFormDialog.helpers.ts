import type { ClientOption, NewClientOption } from './PatientFormDialog.types';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { isFormPath } from '../../../../lib/formPaths';
import { errorMessage, fieldErrorsOf } from '../../../../api/problems';

export function isNew(option: ClientOption | null): option is NewClientOption {
  return option !== null && 'newClient' in option;
}

function placedErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown) {
  const values = form.getValues();
  return fieldErrorsOf(err).filter((detail) => isFormPath(values, detail.path));
}

export function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): void {
  const values = form.getValues();
  for (const detail of fieldErrorsOf(err))
    if (isFormPath(values, detail.path)) form.setError(detail.path, { message: detail.message });
}

export function unplacedMessage<T extends FieldValues>(
  err: unknown,
  form: UseFormReturn<T>,
  fallback: string,
): string | undefined {
  if (!err || placedErrors(form, err).length > 0) return undefined;
  return errorMessage(err, fallback);
}
