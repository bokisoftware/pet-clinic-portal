import * as z from 'zod';

export function plainMessage(issue: z.core.$ZodRawIssue): string | undefined {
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
