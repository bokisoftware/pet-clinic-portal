import './DataTable.css';
import { SEARCH_DELAY_MS } from './DataTable.constants';
import { useMemo } from 'react';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TablePagination from '@mui/material/TablePagination';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import { EmptyState } from '../EmptyState';
import { usePhone } from '../../../hooks/usePhone';
import { DataTableCards } from './DataTableCards';
import { DataTableGrid } from './DataTableGrid';
import { columnsWorthShowing, pageOf, sortedRows, toggledSort, worthSearching } from './DataTable.helpers';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

function useTableParams(defaultSort: DefaultSort | undefined): TableParams {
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

export type SortDirection = 'asc' | 'desc';

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right';
  hideOnNarrow?: boolean;
  hideWhenSame?: boolean;
};

export type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  rowHref?: ((row: T) => string) | undefined;
  searchText?: ((row: T) => string) | undefined;
  searchPlaceholder?: string | undefined;
  searchTestId?: string | undefined;
  toolbar?: ReactNode | undefined;
  defaultSort?: DefaultSort | undefined;
  pageSize?: number | undefined;
  total?: number | undefined;
  emptyMessage: string;
  phoneCard?: ((row: T) => ReactNode) | undefined;
  testId?: string | undefined;
  rowTestId?: string | undefined;
};

type Typed = { over: string; value: string };

export type TableParams = {
  query: string;
  draft: string;
  typeSearch: (value: string) => void;
  sortKey: string | undefined;
  sortDirection: SortDirection;
  page: number;
  update: (changes: Record<string, string | null>) => void;
};

type DefaultSort = { key: string; direction: SortDirection };

export type RowOrder<T> = {
  query: string;
  searchText?: ((row: T) => string) | undefined;
  sortKey: string | undefined;
  sortDirection: SortDirection;
};

export type Paging = { total: number | undefined; page: number; pageSize: number };

export type PageView<T> = { count: number; page: number; pageRows: T[] };

export type SearchState = { searchText: unknown; total: number | undefined; rows: number; query: string };

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  rowHref,
  searchText,
  searchPlaceholder = 'Search',
  searchTestId,
  toolbar,
  defaultSort,
  pageSize = 25,
  total,
  emptyMessage,
  phoneCard,
  testId,
  rowTestId,
}: Props<T>) {
  const phone = usePhone();
  const table = useTableParams(defaultSort);
  const { query, sortKey, sortDirection } = table;
  const visible = useMemo(
    () =>
      total === undefined ? sortedRows(rows, columns, { query, searchText, sortKey, sortDirection }) : rows,
    [rows, columns, query, searchText, sortKey, sortDirection, total],
  );
  const { count, page, pageRows } = pageOf(visible, { total, page: table.page, pageSize });
  const searchId = searchTestId ?? (testId ? `${testId}-search` : undefined);
  const searchable = worthSearching({ searchText, total, rows: rows.length, query });

  return (
    <Stack className="data-table" data-testid={testId}>
      {(searchable || toolbar) && (
        <Stack direction="row" className="toolbar">
          {searchable && (
            <TextField
              className="search"
              hiddenLabel
              size="small"
              value={table.draft}
              placeholder={searchPlaceholder}
              onChange={(event) => table.typeSearch(event.target.value)}
              slotProps={{
                htmlInput: {
                  'aria-label': searchPlaceholder,
                  'data-testid': searchId,
                },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}
          {toolbar}
        </Stack>
      )}
      {visible.length === 0 && (
        <Paper variant="outlined">
          <EmptyState message={emptyMessage} testId={testId ? `${testId}-empty` : undefined} />
        </Paper>
      )}
      {visible.length > 0 &&
        (phone && phoneCard ? (
          <DataTableCards
            rows={pageRows}
            getRowId={getRowId}
            rowHref={rowHref}
            rowTestId={rowTestId}
            card={phoneCard}
          />
        ) : (
          <DataTableGrid
            rows={pageRows}
            columns={columnsWorthShowing(rows, columns)}
            getRowId={getRowId}
            rowHref={rowHref}
            rowTestId={rowTestId}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSort={(key) => table.update({ sort: toggledSort(key, sortKey, sortDirection), page: null })}
          />
        ))}
      {count > pageSize && (
        <TablePagination
          component="div"
          className="pagination"
          count={count}
          page={page}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[pageSize]}
          onPageChange={(_, next: number) => table.update({ page: next === 0 ? null : String(next + 1) })}
        />
      )}
    </Stack>
  );
}
