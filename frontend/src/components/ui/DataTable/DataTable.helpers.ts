import { SEARCH_FROM } from './DataTable.constants';
import type { SearchState } from './DataTable.types';
import type { Column, PageView, Paging, RowOrder, SortDirection } from './DataTable.types';

export function compareValues(first: string | number, second: string | number): number {
  if (typeof first === 'number' && typeof second === 'number') return first - second;
  return String(first).localeCompare(String(second), undefined, { numeric: true, sensitivity: 'base' });
}

export function sortedRows<T>(rows: T[], columns: Column<T>[], order: RowOrder<T>): T[] {
  const needle = order.query.trim().toLowerCase();
  const { searchText } = order;
  const filtered =
    needle && searchText ? rows.filter((row) => searchText(row).toLowerCase().includes(needle)) : rows;
  const sortValue = columns.find((column) => column.key === order.sortKey)?.sortValue;
  if (!sortValue) return filtered;
  const sorted = [...filtered].sort((first, second) => compareValues(sortValue(first), sortValue(second)));
  return order.sortDirection === 'desc' ? sorted.reverse() : sorted;
}

export function pageOf<T>(visible: T[], { total, page, pageSize }: Paging): PageView<T> {
  const count = total ?? visible.length;
  const shown = Math.min(page, Math.max(1, Math.ceil(count / pageSize)) - 1);
  const pageRows =
    total === undefined ? visible.slice(shown * pageSize, shown * pageSize + pageSize) : visible;
  return { count, page: shown, pageRows };
}

export function toggledSort(key: string, sortKey: string | undefined, sortDirection: SortDirection): string {
  return `${key}:${sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc'}`;
}

export function worthSearching(table: SearchState, from = SEARCH_FROM): boolean {
  if (!table.searchText) return false;
  return table.total !== undefined || table.rows > from || table.query !== '';
}

export function columnsWorthShowing<T>(rows: T[], columns: Column<T>[]): Column<T>[] {
  return columns.filter((column) => {
    const valueOf = column.sortValue;
    const [firstRow] = rows;
    if (!column.hideWhenSame || !valueOf || firstRow === undefined) return true;
    const first = valueOf(firstRow);
    return rows.some((row) => valueOf(row) !== first);
  });
}
