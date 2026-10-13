import { and, eq, type SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

// Clinic-scoped repository base (section 5 step): every read and write on a clinic-scoped table starts
// from `inClinic(table, clinicId)`, so an unscoped query is visible at a glance.

type ClinicScopedTable = { clinicId: PgColumn }

export function inClinic(table: ClinicScopedTable, clinicId: string, ...more: (SQL | undefined)[]): SQL {
  const where = and(eq(table.clinicId, clinicId), ...more)
  if (!where) throw new Error('inClinic produced an empty condition')
  return where
}
