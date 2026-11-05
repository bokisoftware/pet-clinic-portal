import type { QueryKey, UseQueryOptions } from '@tanstack/react-query';

export type Props<TError, TKey extends QueryKey> = {
  label: string;
  title: string;
  filename: string;
  pdf: UseQueryOptions<Blob, TError, Blob, TKey>;
  testId: string;
  variant?: 'outlined' | 'text' | undefined;
};
