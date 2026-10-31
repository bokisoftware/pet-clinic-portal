import { describe, expect, it } from 'vitest'
import {
  ADMIN_DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  demoAccountsEnabled,
  ownerDemoAccounts,
  STAFF_DEMO_ACCOUNTS,
} from './demoAccounts'

describe('demo accounts', () => {
  it('lists the seeded owners of a known clinic and none for an unknown one', () => {
    expect(ownerDemoAccounts('north-paws').map((a) => a.email)).toEqual([
      'mia.walker@petportal.test',
      'sam.rivers@petportal.test',
    ])
    expect(ownerDemoAccounts('south-tails')).toHaveLength(2)
    expect(ownerDemoAccounts('nowhere')).toEqual([])
  })

  it('offers staff and admin accounts with the shared demo password', () => {
    expect(STAFF_DEMO_ACCOUNTS.every((a) => a.email.endsWith('.test'))).toBe(true)
    expect(ADMIN_DEMO_ACCOUNTS[0]?.email).toBe('admin@petportal.test')
    expect(DEMO_PASSWORD).toBe('Passw0rd!')
    expect(demoAccountsEnabled).toBe(true)
  })
})
