import './DataTable.css';
import { useMemo } from 'react';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TablePagination from '@mui/material/TablePagination';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import { EmptyState } from '../EmptyState';
import { usePhone } from '../../../lib/usePhone';
import { DataTableCards } from './DataTableCards';
import { DataTableGrid } from './DataTableGrid';
import { useTableParams } from './DataTable.hooks';
import { pageOf, sortedRows, toggledSort } from './DataTable.helpers';
import { SEARCH_FROM } from './DataTable.constants';
import type { Props } from './DataTable.types';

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
  const searchable =
    Boolean(searchText) && (total !== undefined || rows.length > SEARCH_FROM || query !== '');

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
            columns={columns}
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
