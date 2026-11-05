import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index.js';

export type Db = NodePgDatabase<typeof schema>;
export type DbHandle = { db: Db; close: () => Promise<void> };

export function withoutEmptyName(config: unknown): unknown {
  if (typeof config !== 'object' || config === null || !('name' in config) || config.name !== undefined)
    return config;
  return Object.fromEntries(Object.entries(config).filter(([key]) => key !== 'name'));
}

function traceableQueries(client: pg.PoolClient): void {
  const query: (...args: unknown[]) => unknown = client.query.bind(client);
  Reflect.set(client, 'query', (config: unknown, ...rest: unknown[]) =>
    query(withoutEmptyName(config), ...rest),
  );
}

export type PoolErrorHandler = (error: Error) => void;

const ignorePoolError: PoolErrorHandler = () => undefined;

export function createPool(databaseUrl: string, onError: PoolErrorHandler = ignorePoolError): pg.Pool {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  pool.on('connect', traceableQueries);
  pool.on('error', onError);
  return pool;
}

export function createDb(databaseUrl: string, onPoolError?: PoolErrorHandler): DbHandle {
  const pool = createPool(databaseUrl, onPoolError);
  const db = drizzle(pool, { schema });
  return { db, close: () => pool.end() };
}
