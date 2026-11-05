import type { FieldValues, Path } from 'react-hook-form';

export function isFormPath<T extends FieldValues>(values: T, path: string): path is Path<T> {
  const [head] = path.split('.');
  return head !== undefined && head !== '' && head in values;
}
