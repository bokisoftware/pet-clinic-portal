import { describe, expect, it } from 'vitest'
import { splitSpecialties, toCreateStaffInput, toUpdateStaffInput } from './StaffFormDialog'

describe('StaffFormDialog mapping', () => {
  it('splits and trims comma-separated specialties', () => {
    expect(splitSpecialties(' surgery, dentistry ,, ')).toEqual(['surgery', 'dentistry'])
    expect(splitSpecialties('')).toEqual([])
  })

  it('builds create and update bodies', () => {
    const v = {
      email: ' New@X.com ',
      password: 'Passw0rd!',
      displayName: ' Dr New ',
      specialties: 'exotics',
      isManager: true,
    }
    expect(toCreateStaffInput(v)).toEqual({
      email: 'New@X.com',
      password: 'Passw0rd!',
      displayName: 'Dr New',
      specialties: ['exotics'],
      isManager: true,
    })
    expect(toUpdateStaffInput(v)).toEqual({ displayName: 'Dr New', specialties: ['exotics'] })
  })
})
