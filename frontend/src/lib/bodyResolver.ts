import { toNestErrors } from '@hookform/resolvers';
import type { FieldError, FieldValues, Resolver } from 'react-hook-form';
import * as z from 'zod';

function plainMessage(issue: z.core.$ZodRawIssue): string | undefined {
  if (issue.input === undefined || issue.input === null || issue.input === '') return 'Required';
  switch (issue.code) {
    case 'too_small':
      if (issue.origin === 'string') return `At least ${String(issue.minimum)} characters`;
      if (issue.origin === 'array') return 'Choose at least one';
      return `At least ${String(issue.minimum)}`;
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

export function bodyResolver<TValues extends FieldValues>(
  schema: z.ZodType,
  toBody: (values: TValues) => unknown = (values) => values,
): Resolver<TValues> {
  return async (values, _context, options) => {
    const result = await schema.safeParseAsync(toBody(values));
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error?.issues ?? []) {
      const [field] = issue.path;
      if (typeof field !== 'string' || !(field in values)) continue;
      errors[issue.path.join('.')] ??= { type: issue.code, message: issue.message };
    }
    if (Object.keys(errors).length === 0) return { values, errors: {} };
    return { values: {}, errors: toNestErrors(errors, options) };
  };
}
