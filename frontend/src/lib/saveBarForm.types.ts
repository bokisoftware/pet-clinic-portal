import type { FieldValues, Path } from 'react-hook-form';

export type ServerField<T extends FieldValues> = (path: string) => Path<T> | 'root' | undefined;
