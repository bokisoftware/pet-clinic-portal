import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema/index.js'

export type Db = NodePgDatabase<typeof schema>
export type DbHandle = { db: Db; close: () => Promise<void> }

export function withoutEmptyName(config: unknown): unknown {
  if (typeof config !== 'object' || config === null || !('name' in config) || config.name !== undefined)
    return config
  return Object.fromEntries(Object.entries(config).filter(([key]) => key !== 'name'))
}

function traceableQueries(client: pg.PoolClient): void {
  const query: (...args: unknown[]) => unknown = client.query.bind(client)
  Reflect.set(client, 'query', (config: unknown, ...rest: unknown[]) =>
    query(withoutEmptyName(config), ...rest),
  )
}

export function createDb(databaseUrl: string): DbHandle {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 })
  pool.on('connect', traceableQueries)
  const db = drizzle(pool, { schema })
  return { db, close: () => pool.end() }
}
