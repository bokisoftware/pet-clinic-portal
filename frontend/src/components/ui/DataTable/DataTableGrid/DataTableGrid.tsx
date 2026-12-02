import './DataTableGrid.css';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import clsx from 'clsx';
import { useNavigate } from 'react-router';
import type { Column, SortDirection } from '../DataTable';

export type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  rowHref?: ((row: T) => string) | undefined;
  rowTestId?: string | undefined;
  sortKey: string | undefined;
  sortDirection: SortDirection;
  onSort: (key: string) => void;
};

export function DataTableGrid<T>({
  rows,
  columns,
  getRowId,
  rowHref,
  rowTestId,
  sortKey,
  sortDirection,
  onSort,
}: Props<T>) {
  const navigate = useNavigate();
  return (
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
                    onClick={() => onSort(column.key)}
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
          {rows.map((row) => {
            const href = rowHref?.(row);
            const open = href ? () => void navigate(href) : undefined;
            return (
              <TableRow
                key={getRowId(row)}
                hover={href !== undefined}
                className={clsx(href && 'linked')}
                data-testid={rowTestId}
                tabIndex={href ? 0 : undefined}
                onClick={open}
                onKeyDown={
                  open
                    ? (event) => {
                        if (event.key === 'Enter' && event.target === event.currentTarget) open();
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
  );
}
