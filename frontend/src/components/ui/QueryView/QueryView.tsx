import './QueryView.css';
import { ErrorState } from '../ErrorState';
import { LoadingState } from '../LoadingState';
import type { Props } from './QueryView.types';

export function QueryView<T>({ query, loading, error, isEmpty, empty, children }: Props<T>) {
  if (query.isPending) return <LoadingState label={loading} />;
  if (query.isError || query.data === undefined)
    return <ErrorState message={error} onRetry={() => void query.refetch()} />;
  if (empty !== undefined && isEmpty?.(query.data)) return empty;
  return children(query.data);
}
