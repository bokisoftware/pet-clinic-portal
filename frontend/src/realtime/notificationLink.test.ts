import { describe, expect, it } from 'vitest'
import type { Me, Notification } from '../api/types'
import { notificationLink } from './notificationLink'

const owner: Me = {
  id: 'u1',
  email: 'o@x',
  role: 'owner',
  displayName: 'Mia',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
}
const vet: Me = { ...owner, id: 'v1', role: 'vet' }
const admin: Me = { ...owner, id: 'a1', role: 'admin', clinicId: null, clinicSlug: null }

const n = (kind: Notification['kind'], data: Notification['data']): Notification => ({
  id: 'n1',
  clinicId: 'c1',
  recipientUserId: 'u1',
  kind,
  title: 't',
  body: 'b',
  data,
  readAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
})

describe('notificationLink', () => {
  it('sends vets to the appointment and owners to their appointments list', () => {
    expect(notificationLink(n('appointment.requested', { appointmentId: 'a1', petId: 'p1' }), vet)).toBe(
      '/c/north-paws/vet/appointments/a1',
    )
    expect(notificationLink(n('appointment.confirmed', { appointmentId: 'a1', petId: 'p1' }), owner)).toBe(
      '/c/north-paws/owner/appointments',
    )
  })

  it('sends record and vaccination notifications to the pet', () => {
    expect(notificationLink(n('vaccination.due', { petId: 'p1', recordId: 'r1' }), owner)).toBe(
      '/c/north-paws/owner/pets/p1',
    )
    expect(notificationLink(n('record.created', { petId: 'p1', recordId: 'r1' }), vet)).toBe(
      '/c/north-paws/vet/patients/p1',
    )
  })

  it('falls back to the home route', () => {
    expect(notificationLink(n('appointment.reminder', {}), owner)).toBe('/c/north-paws/owner/pets')
    expect(notificationLink(n('appointment.requested', { appointmentId: 'a1' }), admin)).toBe(
      '/admin/clinics',
    )
  })
})
