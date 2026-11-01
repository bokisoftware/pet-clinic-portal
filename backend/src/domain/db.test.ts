import { describe, expect, it } from 'vitest'
import { withoutEmptyName } from './db.js'

describe('withoutEmptyName', () => {
  it('drops a name key with no value so the SQL commenter can tag the query', () => {
    expect(withoutEmptyName({ text: 'select 1', name: undefined, rowMode: 'array' })).toEqual({
      text: 'select 1',
      rowMode: 'array',
    })
  })

  it('keeps named prepared statements and plain strings as they are', () => {
    const named = { text: 'select 1', name: 'q1' }
    expect(withoutEmptyName(named)).toBe(named)
    expect(withoutEmptyName('select 1')).toBe('select 1')
  })
})
