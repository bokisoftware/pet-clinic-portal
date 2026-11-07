import type { Column, RowOrder } from './DataTable.types';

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
