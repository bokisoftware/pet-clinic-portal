import type { UseFormReturn } from 'react-hook-form';
import type { CreateClinicBody } from '../../../../api/generated';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../api/problems';
import { firstField } from '../../../../lib/bodyResolver';
import { hoursField, toOpeningHours } from '../../../../lib/openingHours';
import type { ClinicFormValues } from './ClinicFormDialog.types';
import { TEXT_FIELDS } from './ClinicFormDialog.constants';

export function toClinicInput(values: ClinicFormValues): CreateClinicBody {
  return {
    slug: values.slug.trim(),
    name: values.name.trim(),
    address: values.address.trim(),
    timezone: values.timezone.trim(),
    openingHours: toOpeningHours(values.hours),
  };
}

function isTextField(field: string | undefined): field is (typeof TEXT_FIELDS)[number] {
  return TEXT_FIELDS.some((name) => name === field);
}

export function showServerErrors(form: UseFormReturn<ClinicFormValues>, err: unknown): void {
  const details = fieldErrorsOf(err);
  for (const detail of details) {
    const field = detail.path.split('.')[0];
    if (isTextField(field)) form.setError(field, { message: detail.message });
    else form.setError('root', { message: `${detail.path}: ${detail.message}` });
  }
  if (details.length === 0) form.setError('root', { message: errorMessage(err, SAVE_FAILED) });
}

export function clinicField(path: readonly PropertyKey[], values: ClinicFormValues): string | undefined {
  return path[0] === 'openingHours' ? hoursField('hours.')(path.slice(1)) : firstField(path, values);
}
