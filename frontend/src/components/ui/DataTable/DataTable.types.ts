import type { ReactNode } from 'react';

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

export type Typed = { over: string; value: string };

export type TableParams = {
  query: string;
  draft: string;
  typeSearch: (value: string) => void;
  sortKey: string | undefined;
  sortDirection: SortDirection;
  page: number;
  update: (changes: Record<string, string | null>) => void;
};

export type DefaultSort = { key: string; direction: SortDirection };

export type RowOrder<T> = {
  query: string;
  searchText?: ((row: T) => string) | undefined;
  sortKey: string | undefined;
  sortDirection: SortDirection;
};

export type Paging = { total: number | undefined; page: number; pageSize: number };

export type PageView<T> = { count: number; page: number; pageRows: T[] };

export type SearchState = { searchText: unknown; total: number | undefined; rows: number; query: string };
