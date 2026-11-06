import type { Db } from '../../src/db/connection.js';
import { truncateAll } from '../../src/db/seed/index.js';

export async function resetDb(db: Db): Promise<void> {
  await truncateAll(db);
}

export async function expectDbError(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  if (caught === undefined)
    throw new Error(`expected a database error matching ${pattern}, but the query succeeded`);
  const messages: string[] = [];
  let cursor: unknown = caught;
  while (cursor instanceof Error) {
    messages.push(cursor.message);
    cursor = cursor.cause;
  }
  const joined = messages.join(' | ');
  if (!pattern.test(joined)) throw new Error(`expected a database error matching ${pattern}, got: ${joined}`);
}
