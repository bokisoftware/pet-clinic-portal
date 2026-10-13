import type { NewOwner } from '../../schema/owners.js'
import { must, type Manifest } from '../manifest.js'

const PHONES: Record<string, string> = {
  miaWalker: '+49 30 1234 5601',
  samRiversNorth: '+49 30 1234 5602',
  noahReed: '+1 212 555 0103',
  samRiversSouth: '+1 212 555 0104',
}

// One owners row per owner user; clinic_id copies the user's (section 6).
export function ownerRows(m: Manifest): NewOwner[] {
  return Object.entries(m.owners).map(([key, o]) => {
    const user = must(m.users, o.user, 'users')
    if (user.clinic === null) throw new Error(`manifest: owner ${key} points at a user without a clinic`)
    return {
      id: o.id,
      userId: user.id,
      clinicId: must(m.clinics, user.clinic, 'clinics').id,
      phone: PHONES[key] ?? '+00 000 000 0000',
    }
  })
}
