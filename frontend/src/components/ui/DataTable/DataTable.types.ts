import type { ReactNode } from 'react';

export type SortDirection = 'asc' | 'desc';

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right';
  hideOnNarrow?: boolean;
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
  defaultSort?: { key: string; direction: SortDirection } | undefined;
  pageSize?: number | undefined;
  emptyMessage: string;
  phoneCard?: ((row: T) => ReactNode) | undefined;
  testId?: string | undefined;
  rowTestId?: string | undefined;
};

export type Typed = { over: string; value: string };
