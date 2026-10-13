import type { NewUser } from '../../schema/users.js'
import { must, type Manifest } from '../manifest.js'

const SPECIALTIES: Record<string, string[]> = {
  anaNovak: ['general', 'surgery'],
  benCarter: ['dentistry'],
  weiChen: ['general'],
  luciaRomero: ['exotics'],
}

// Section 16.4: admin, four vets, four owners (Sam Rivers twice: one account per clinic).
export function userRows(m: Manifest, passwordHash: string): NewUser[] {
  return Object.entries(m.users).map(([key, u]) => {
    const clinicId = u.clinic === null ? null : must(m.clinics, u.clinic, 'clinics').id
    return {
      id: u.id,
      clinicId,
      email: u.email,
      passwordHash,
      role: u.role,
      displayName: u.displayName,
      specialties: u.role === 'vet' ? (SPECIALTIES[key] ?? []) : null,
      isActive: true,
    }
  })
}
