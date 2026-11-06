import { describe, expect, it } from 'vitest';
import { createPool, withoutEmptyName } from './connection.js';

describe('withoutEmptyName', () => {
  it('drops a name key with no value so the SQL commenter can tag the query', () => {
    expect(withoutEmptyName({ text: 'select 1', name: undefined, rowMode: 'array' })).toEqual({
      text: 'select 1',
      rowMode: 'array',
    });
  });

  it('keeps named prepared statements and plain strings as they are', () => {
    const named = { text: 'select 1', name: 'q1' };
    expect(withoutEmptyName(named)).toBe(named);
    expect(withoutEmptyName('select 1')).toBe('select 1');
  });
});

describe('createPool', () => {
  it('hands an idle client error such as an admin shutdown to the handler instead of crashing', async () => {
    const seen: string[] = [];
    const pool = createPool('postgres://user:pass@127.0.0.1:1/none', (error) => seen.push(error.message));
    const shutdown = Object.assign(new Error('terminating connection due to administrator command'), {
      code: '57P01',
    });
    expect(() => pool.emit('error', shutdown)).not.toThrow();
    expect(seen).toEqual(['terminating connection due to administrator command']);
    await pool.end();
  });

  it('keeps the process alive without a handler', async () => {
    const pool = createPool('postgres://user:pass@127.0.0.1:1/none');
    expect(() => pool.emit('error', new Error('admin shutdown'))).not.toThrow();
    await pool.end();
  });
});
