import './QueryView.css';
import { ErrorState } from '../ErrorState';
import { LoadingState } from '../LoadingState';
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

export function QueryView<T>({ query, loading, error, isEmpty, empty, children }: Props<T>) {
  if (query.isPending) return <LoadingState label={loading} />;
  if (query.isError || query.data === undefined)
    return <ErrorState message={error} onRetry={() => void query.refetch()} />;
  if (empty !== undefined && isEmpty?.(query.data)) return empty;
  return children(query.data);
}
