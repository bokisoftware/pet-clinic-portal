import type { NewClinic } from '../../schema/clinics.js'
import { must, type Manifest } from '../manifest.js'

// Section 16.4: two clinics in different time zones.
export function clinicRows(m: Manifest): NewClinic[] {
  const north = must(m.clinics, 'northPaws', 'clinics')
  const south = must(m.clinics, 'southTails', 'clinics')
  return [
    {
      id: north.id,
      slug: north.slug,
      name: north.name,
      address: '12 Birch Street',
      timezone: north.timezone,
      openingHours: {
        mon: { open: '08:00', close: '18:00' },
        tue: { open: '08:00', close: '18:00' },
        wed: { open: '08:00', close: '18:00' },
        thu: { open: '08:00', close: '18:00' },
        fri: { open: '08:00', close: '18:00' },
        sat: { open: '09:00', close: '13:00' },
        sun: null,
      },
      isActive: true,
    },
    {
      id: south.id,
      slug: south.slug,
      name: south.name,
      address: '8 Harbor Road',
      timezone: south.timezone,
      openingHours: {
        mon: { open: '09:00', close: '17:00' },
        tue: { open: '09:00', close: '17:00' },
        wed: { open: '09:00', close: '17:00' },
        thu: { open: '09:00', close: '17:00' },
        fri: { open: '09:00', close: '17:00' },
        sat: null,
        sun: null,
      },
      isActive: true,
    },
  ]
}
