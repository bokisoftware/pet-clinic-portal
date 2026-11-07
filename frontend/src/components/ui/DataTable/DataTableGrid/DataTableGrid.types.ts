import type { Column, SortDirection } from '../DataTable.types';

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
