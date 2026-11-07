export function firstRow<T>(rows: readonly T[], table: string): T {
  const [row] = rows;
  if (row === undefined) throw new Error(`insert into ${table} returned no row`);
  return row;
}
