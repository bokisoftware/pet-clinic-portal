import { describe, expect, it } from 'vitest';
import { firstRow } from './rows.js';

describe('firstRow', () => {
  it('returns the inserted row and names the table when there is none', () => {
    expect(firstRow([{ id: 'a' }], 'pets')).toEqual({ id: 'a' });
    expect(() => firstRow([], 'pets')).toThrow('insert into pets returned no row');
  });
});
