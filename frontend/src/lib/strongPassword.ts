import {
  set,
  type FieldError,
  type FieldErrors,
  type FieldValues,
  type Path,
  type Resolver,
} from 'react-hook-form';
import { judgePassword } from './passwordStrength';

export function strongPassword<TValues extends FieldValues>(
  resolver: Resolver<TValues>,
  field: Path<TValues>,
  relatedOf: (values: TValues) => readonly string[] = () => [],
): Resolver<TValues> {
  return async (values, context, options) => {
    const checked = await resolver(values, context, options);
    const password: unknown = values[field];
    if (field in checked.errors || typeof password !== 'string' || password === '') return checked;
    const verdict = await judgePassword(password, relatedOf(values));
    if (verdict.strong) return checked;
    const weak: FieldError = { type: 'weak', message: `Too easy to guess. ${verdict.advice}` };
    const errors: FieldErrors<TValues> = { ...checked.errors };
    set(errors, field, weak);
    return { values: {}, errors };
  };
}
