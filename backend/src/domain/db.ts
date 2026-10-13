import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema/index.js'

// Drizzle client factory (section 3). The pool is created once per process in buildDeps.

export type Db = NodePgDatabase<typeof schema>
export type DbHandle = { db: Db; close: () => Promise<void> }

export function createDb(databaseUrl: string): DbHandle {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 })
  const db = drizzle(pool, { schema })
  return { db, close: () => pool.end() }
}
