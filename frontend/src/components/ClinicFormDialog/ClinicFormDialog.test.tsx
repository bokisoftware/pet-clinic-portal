import { describe, expect, it } from 'vitest'
import type { Clinic } from '../../api/types'
import { toClinicInput, toValues } from './ClinicFormDialog'

const clinic: Clinic = {
  id: 'c1',
  slug: 'north-paws',
  name: 'North Paws',
  address: '12 Birch',
  timezone: 'Europe/Berlin',
  isActive: true,
  openingHours: {
    mon: { open: '08:00', close: '18:00' },
    tue: null,
    wed: null,
    thu: null,
    fri: null,
    sat: { open: '09:00', close: '13:00' },
    sun: null,
  },
}

describe('ClinicFormDialog mapping', () => {
  it('round-trips opening hours: closed days become null, open days keep their times', () => {
    const values = toValues(clinic)
    expect(values.hours.mon).toEqual({ open: true, from: '08:00', to: '18:00' })
    expect(values.hours.tue.open).toBe(false)
    const input = toClinicInput(values)
    expect(input.openingHours).toEqual(clinic.openingHours)
    expect(input.slug).toBe('north-paws')
  })

  it('defaults a new clinic to weekdays 09:00–17:00', () => {
    const input = toClinicInput(toValues(undefined))
    expect(input.openingHours.mon).toEqual({ open: '09:00', close: '17:00' })
    expect(input.openingHours.sat).toBeNull()
  })
})
