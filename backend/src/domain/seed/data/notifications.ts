import { addDays, zonedTimeHm } from '../../../common/time.js'
import { formatDay, formatWhen } from '../../../common/notify-text.js'
import type { NewAppointment } from '../../schema/appointments.js'
import type { NewNotification } from '../../schema/notifications.js'
import type { NewRecord } from '../../schema/records.js'
import { must, type Manifest } from '../manifest.js'

// Section 16.4 notifications. Titles follow the examples in 12.4; reminders carry a dedupe key.

export function notificationRows(
  m: Manifest,
  now: Date,
  appointments: NewAppointment[],
  records: NewRecord[],
): NewNotification[] {
  const id = (key: string) => must(m.notifications, key, 'notifications')
  const user = (key: string) => must(m.users, key, 'users').id
  const clinic = (key: string) => must(m.clinics, key, 'clinics').id
  const pet = (key: string) => must(m.pets, key, 'pets')
  const appointment = (key: string) => {
    const row = appointments.find((a) => a.id === must(m.appointments, key, 'appointments'))
    if (!row) throw new Error(`seed: appointment ${key} missing`)
    return row
  }
  const record = (key: string) => {
    const row = records.find((r) => r.id === must(m.records, key, 'records'))
    if (!row) throw new Error(`seed: record ${key} missing`)
    return row
  }
  const dueDay = (r: NewRecord) => formatDay('nextDueAt' in r.data ? (r.data.nextDueAt ?? '') : '')

  const maxFollowUp = appointment('maxFollowUpRequested')
  const rockyRabiesAppt = appointment('rockyRabiesRequested')
  const lunaCheckup = appointment('lunaCheckupConfirmed')
  const maxEar = appointment('maxEarCompleted')
  const maxRabies = record('maxRabies')
  const rockyRabies = record('rockyRabies')

  return [
    {
      id: id('anaRequested'),
      clinicId: clinic('northPaws'),
      recipientUserId: user('anaNovak'),
      kind: 'appointment.requested',
      title: `New booking: ${pet('max').name}, ${formatWhen(maxFollowUp.startsAt, 'Europe/Berlin')}`,
      body: `Mia Walker requested an appointment for Max: ${maxFollowUp.reason}`,
      data: { petId: pet('max').id, appointmentId: maxFollowUp.id! },
      readAt: null,
      createdAt: addDays(now, -1),
    },
    {
      id: id('weiRequested'),
      clinicId: clinic('southTails'),
      recipientUserId: user('weiChen'),
      kind: 'appointment.requested',
      title: `New booking: ${pet('rocky').name}, ${formatWhen(rockyRabiesAppt.startsAt, 'America/New_York')}`,
      body: `Noah Reed requested an appointment for Rocky: ${rockyRabiesAppt.reason}`,
      data: { petId: pet('rocky').id, appointmentId: rockyRabiesAppt.id! },
      readAt: null,
      createdAt: addDays(now, -1),
    },
    {
      id: id('miaVaccinationDue'),
      clinicId: clinic('northPaws'),
      recipientUserId: user('miaWalker'),
      kind: 'vaccination.due',
      title: `Max: Rabies due on ${dueDay(maxRabies)}`,
      body: "Max's Rabies vaccination is due soon. Book a visit with North Paws to keep it up to date.",
      data: { petId: pet('max').id, recordId: maxRabies.id! },
      dedupeKey: `vaccination.due:${maxRabies.id}`,
      readAt: null,
      createdAt: addDays(now, -2),
    },
    {
      id: id('noahVaccinationDue'),
      clinicId: clinic('southTails'),
      recipientUserId: user('noahReed'),
      kind: 'vaccination.due',
      title: `Rocky: Rabies due on ${dueDay(rockyRabies)}`,
      body: "Rocky's Rabies vaccination is due soon. Book a visit with South Tails to keep it up to date.",
      data: { petId: pet('rocky').id, recordId: rockyRabies.id! },
      dedupeKey: `vaccination.due:${rockyRabies.id}`,
      readAt: null,
      createdAt: addDays(now, -2),
    },
    {
      id: id('samNorthConfirmed'),
      clinicId: clinic('northPaws'),
      recipientUserId: user('samRiversNorth'),
      kind: 'appointment.confirmed',
      title: `Confirmed: ${pet('luna').name}, ${formatWhen(lunaCheckup.startsAt, 'Europe/Berlin')} with Dr. Ben Carter`,
      body: 'Your appointment for Luna has been confirmed by Dr. Ben Carter.',
      data: { petId: pet('luna').id, appointmentId: lunaCheckup.id! },
      readAt: addDays(now, -3),
      createdAt: addDays(now, -4),
    },
    {
      // Every kind has a seed row (section 22.6): a reminder for Luna's confirmed check-up, already read so Sam's
      // unread count stays 0 (section 16.3). The dedupe key matches what the job would use.
      id: id('samNorthReminder'),
      clinicId: clinic('northPaws'),
      recipientUserId: user('samRiversNorth'),
      kind: 'appointment.reminder',
      title: `Reminder: ${pet('luna').name} on ${lunaCheckup.startsAt.toISOString().slice(0, 10)} at ${zonedTimeHm(lunaCheckup.startsAt, 'Europe/Berlin')}`,
      body: 'Your appointment for Luna is coming up. See you soon.',
      data: { petId: pet('luna').id, appointmentId: lunaCheckup.id! },
      dedupeKey: `appointment.reminder:${lunaCheckup.id}`,
      readAt: addDays(now, -1),
      createdAt: addDays(now, -1),
    },
    {
      id: id('miaCompleted'),
      clinicId: clinic('northPaws'),
      recipientUserId: user('miaWalker'),
      kind: 'appointment.completed',
      title: `Visit summary for ${pet('max').name} is ready`,
      body: 'Dr. Ana Novak completed the visit for Max.',
      data: { petId: pet('max').id, appointmentId: maxEar.id! },
      readAt: addDays(now, -13),
      createdAt: addDays(now, -14),
    },
  ]
}
