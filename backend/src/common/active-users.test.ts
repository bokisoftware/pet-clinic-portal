import { describe, expect, it } from 'vitest'
import { FakeClock } from '../../test/fakes/clock.js'
import { ACTIVE_USER_TTL_MS, ActiveUsers } from './active-users.js'

describe('ActiveUsers', () => {
  it('caches a lookup for the TTL, then asks again', async () => {
    const clock = new FakeClock(new Date('2026-10-30T10:00:00.000Z'))
    let active = true
    let lookups = 0
    const users = new ActiveUsers(async () => {
      lookups += 1
      return active
    }, clock)
    expect(await users.isActive('u1')).toBe(true)
    active = false
    expect(await users.isActive('u1')).toBe(true)
    clock.advance(ACTIVE_USER_TTL_MS)
    expect(await users.isActive('u1')).toBe(false)
    expect(lookups).toBe(2)
  })
})
