import './DataTable.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import clsx from 'clsx';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { EmptyState } from '../EmptyState';
import { usePhone } from '../../../lib/usePhone';
import type { SortDirection, Props, Typed } from './DataTable.types';
import { SEARCH_DELAY_MS } from './DataTable.constants';
import { compareValues } from './DataTable.helpers';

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
  emptyMessage,
  phoneCard,
  testId,
  rowTestId,
}: Props<T>) {
  const phone = usePhone();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [typed, setTyped] = useState<Typed | null>(null);
  const draft = typed?.over === query ? typed.value : query;
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);

  function typeSearch(value: string) {
    setTyped({ over: query, value });
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => update({ q: value, page: null }), SEARCH_DELAY_MS);
  }
  const [rawKey, rawDirection] = (params.get('sort') ?? '').split(':');
  const sortKey = rawKey || defaultSort?.key;
  const sortDirection: SortDirection =
    rawDirection === 'asc' || rawDirection === 'desc' ? rawDirection : (defaultSort?.direction ?? 'asc');
  const page = Math.max(0, Number(params.get('page') ?? '1') - 1);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered =
      needle && searchText ? rows.filter((row) => searchText(row).toLowerCase().includes(needle)) : rows;
    const column = columns.find((c) => c.key === sortKey);
    if (!column?.sortValue) return filtered;
    const value = column.sortValue;
    const sorted = [...filtered].sort((a, b) => compareValues(value(a), value(b)));
    return sortDirection === 'desc' ? sorted.reverse() : sorted;
  }, [rows, columns, query, searchText, sortKey, sortDirection]);

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = visible.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const search = searchText && (
    <TextField
      className="search"
      hiddenLabel
      size="small"
      value={draft}
      placeholder={searchPlaceholder}
      onChange={(event) => typeSearch(event.target.value)}
      slotProps={{
        htmlInput: {
          'aria-label': searchPlaceholder,
          'data-testid': searchTestId ?? (testId ? `${testId}-search` : undefined),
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
  );

  const pagination = visible.length > pageSize && (
    <TablePagination
      component="div"
      className="pagination"
      count={visible.length}
      page={safePage}
      rowsPerPage={pageSize}
      rowsPerPageOptions={[pageSize]}
      onPageChange={(_, next: number) => update({ page: next === 0 ? null : String(next + 1) })}
    />
  );

  return (
    <Stack className="data-table" data-testid={testId}>
      {(search || toolbar) && (
        <Stack direction="row" className="toolbar">
          {search}
          {toolbar}
        </Stack>
      )}
      {visible.length === 0 && (
        <Paper variant="outlined">
          <EmptyState message={emptyMessage} testId={testId ? `${testId}-empty` : undefined} />
        </Paper>
      )}
      {visible.length > 0 && phone && phoneCard && (
        <Stack className="cards">
          {pageRows.map((row) => (
            <Card key={getRowId(row)} className="card" data-testid={rowTestId}>
              {rowHref ? (
                <CardActionArea component={Link} to={rowHref(row)} className="card-action">
                  {phoneCard(row)}
                </CardActionArea>
              ) : (
                <Stack className="card-action">{phoneCard(row)}</Stack>
              )}
            </Card>
          ))}
        </Stack>
      )}
      {visible.length > 0 && !(phone && phoneCard) && (
        <TableContainer component={Paper} variant="outlined" className="table-scroll">
          <Table size="small">
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align ?? 'left'}
                    className={clsx(column.hideOnNarrow && 'narrow-hidden')}
                    sortDirection={sortKey === column.key ? sortDirection : false}
                  >
                    {column.sortValue ? (
                      <TableSortLabel
                        active={sortKey === column.key}
                        direction={sortKey === column.key ? sortDirection : 'asc'}
                        onClick={() =>
                          update({
                            sort: `${column.key}:${sortKey === column.key && sortDirection === 'asc' ? 'desc' : 'asc'}`,
                            page: null,
                          })
                        }
                      >
                        {column.header}
                      </TableSortLabel>
                    ) : (
                      column.header
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((row) => {
                const href = rowHref?.(row);
                return (
                  <TableRow
                    key={getRowId(row)}
                    hover={href !== undefined}
                    className={clsx(href && 'linked')}
                    data-testid={rowTestId}
                    tabIndex={href ? 0 : undefined}
                    onClick={href ? () => void navigate(href) : undefined}
                    onKeyDown={
                      href
                        ? (event) => {
                            if (event.key === 'Enter' && event.target === event.currentTarget)
                              void navigate(href);
                          }
                        : undefined
                    }
                  >
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        align={column.align ?? 'left'}
                        className={clsx(column.hideOnNarrow && 'narrow-hidden')}
                      >
                        {column.render(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {pagination}
    </Stack>
  );
}
