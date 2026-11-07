import type { ReactNode } from 'react';

export type ViewedQuery<T> = {
  isPending: boolean;
  isError: boolean;
  data: T | undefined;
  refetch: () => Promise<unknown>;
};

export type Props<T> = {
  query: ViewedQuery<T>;
  loading: string;
  error: string;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
};
