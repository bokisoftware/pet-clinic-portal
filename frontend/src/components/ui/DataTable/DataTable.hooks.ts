import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { SEARCH_DELAY_MS } from './DataTable.constants';
import type { DefaultSort, TableParams, Typed } from './DataTable.types';

export function useTableParams(defaultSort: DefaultSort | undefined): TableParams {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [typed, setTyped] = useState<Typed | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  const [rawKey, rawDirection] = (params.get('sort') ?? '').split(':');
  return {
    query,
    draft: typed?.over === query ? typed.value : query,
    typeSearch: (value) => {
      setTyped({ over: query, value });
      clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(() => update({ q: value, page: null }), SEARCH_DELAY_MS);
    },
    sortKey: rawKey || defaultSort?.key,
    sortDirection:
      rawDirection === 'asc' || rawDirection === 'desc' ? rawDirection : (defaultSort?.direction ?? 'asc'),
    page: Math.max(0, Number(params.get('page') ?? '1') - 1),
    update,
  };
}
