import { toNestErrors } from '@hookform/resolvers';
import { get, type FieldError, type FieldValues, type Resolver } from 'react-hook-form';
import * as z from 'zod';
import type { FieldOf } from './bodyResolver.types';

function plainMessage(issue: z.core.$ZodRawIssue): string | undefined {
  if (issue.input === undefined || issue.input === null || issue.input === '') return 'Required';
  switch (issue.code) {
    case 'too_small':
      if (issue.origin === 'string') return `At least ${String(issue.minimum)} characters`;
      if (issue.origin === 'array') return 'Choose at least one';
      return issue.inclusive === false
        ? `More than ${String(issue.minimum)}`
        : `At least ${String(issue.minimum)}`;
    case 'too_big':
      if (issue.origin === 'string') return `At most ${String(issue.maximum)} characters`;
      return `At most ${String(issue.maximum)}`;
    case 'invalid_format':
      return issue.format === 'email' ? 'Enter a valid email address' : 'Not in the expected format';
    case 'invalid_value':
      return 'Choose one of the options';
    default:
      return 'Not a valid value';
  }
}

z.config({ customError: plainMessage });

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
