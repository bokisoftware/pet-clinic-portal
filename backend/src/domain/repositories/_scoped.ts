import { and, eq, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

type ClinicScopedTable = { clinicId: PgColumn };

export function inClinic(table: ClinicScopedTable, clinicId: string, ...more: (SQL | undefined)[]): SQL {
  const where = and(eq(table.clinicId, clinicId), ...more);
  if (!where) throw new Error('inClinic produced an empty condition');
  return where;
}
