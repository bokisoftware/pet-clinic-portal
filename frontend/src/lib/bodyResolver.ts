import { toNestErrors } from '@hookform/resolvers';
import { get, type FieldError, type FieldValues, type Resolver } from 'react-hook-form';
import type * as z from 'zod';
import './zodMessages';

export type FieldOf<TValues extends FieldValues> = (
  path: readonly PropertyKey[],
  values: TValues,
) => string | undefined;

export function firstField(path: readonly PropertyKey[], values: FieldValues): string | undefined {
  const [field] = path;
  return typeof field === 'string' && field in values ? path.map(String).join('.') : undefined;
}

export function bodyResolver<TValues extends FieldValues>(
  schema: z.ZodType,
  toBody: (values: TValues) => unknown = (values) => values,
  fieldOf: FieldOf<TValues> = firstField,
): Resolver<TValues> {
  return async (values, _context, options) => {
    const result = await schema.safeParseAsync(toBody(values));
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error?.issues ?? []) {
      const field = fieldOf(issue.path, values);
      if (!field) continue;
      const message = get(values, field) === '' ? 'Required' : issue.message;
      errors[field] ??= { type: issue.code, message };
    }
    if (Object.keys(errors).length === 0) return { values, errors: {} };
    return { values: {}, errors: toNestErrors(errors, options) };
  };
}
