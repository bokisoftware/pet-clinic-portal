import { toNestErrors } from '@hookform/resolvers';
import type { FieldValues, Path, Resolver } from 'react-hook-form';
import { judgePassword } from './passwordStrength';

export function strongPassword<TValues extends FieldValues>(
  resolver: Resolver<TValues>,
  field: Path<TValues>,
  relatedOf: (values: TValues) => readonly string[] = () => [],
): Resolver<TValues> {
  return async (values, context, options) => {
    const checked = await resolver(values, context, options);
    const password: unknown = values[field];
    if (Object.keys(checked.errors).length > 0 || typeof password !== 'string' || password === '')
      return checked;
    const verdict = await judgePassword(password, relatedOf(values));
    if (verdict.strong) return checked;
    const message = `Too easy to guess. ${verdict.advice}`;
    return { values: {}, errors: toNestErrors({ [field]: { type: 'weak', message } }, options) };
  };
}
