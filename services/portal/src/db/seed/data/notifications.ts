import {
  completedText,
  confirmedText,
  formatWhen,
  reminderText,
  requestedText,
  vaccinationDueText,
} from '../../../common/notify-text.js';
import { addDays } from '../../../common/time.js';
import type { NewAppointment } from '../../schema/appointments.js';
import type { NewNotification } from '../../schema/notifications.js';
import type { NewRecord } from '../../schema/records.js';
import { must, type Manifest } from '../manifest.js';

export function notificationRows(
  manifest: Manifest,
  now: Date,
  appointments: NewAppointment[],
  records: NewRecord[],
): NewNotification[] {
  const id = (key: string) => must(manifest.notifications, key, 'notifications');
  const user = (key: string) => must(manifest.users, key, 'users');
  const clinic = (key: string) => must(manifest.clinics, key, 'clinics');
  const pet = (key: string) => must(manifest.pets, key, 'pets');
  const appointmentOf = (key: string) => {
    const wanted = must(manifest.appointments, key, 'appointments');
    const row = appointments.find((candidate) => candidate.id === wanted);
    if (!row) throw new Error(`seed: appointment ${key} missing`);
    return row;
  };
  const vaccinationOf = (key: string) => {
    const wanted = must(manifest.records, key, 'records');
    const row = records.find((candidate) => candidate.id === wanted);
    if (!row || !('nextDueAt' in row.data) || !row.data.nextDueAt)
      throw new Error(`seed: vaccination ${key} missing`);
    return { id: row.id ?? '', vaccine: row.data.vaccine, nextDueAt: row.data.nextDueAt };
  };
  const visitOf = (appointment: NewAppointment, petKey: string, timeZone: string) => ({
    petName: pet(petKey).name,
    when: formatWhen(appointment.startsAt, timeZone),
    reason: appointment.reason,
  });

  const maxFollowUp = appointmentOf('maxFollowUpRequested');
  const rockyRabiesAppt = appointmentOf('rockyRabiesRequested');
  const lunaCheckup = appointmentOf('lunaCheckupConfirmed');
  const maxEar = appointmentOf('maxEarCompleted');
  const maxRabies = vaccinationOf('maxRabies');
  const rockyRabies = vaccinationOf('rockyRabies');
  const north = clinic('northPaws');
  const south = clinic('southTails');

  return [
    {
      id: id('annRequested'),
      clinicId: north.id,
      recipientUserId: user('annJames').id,
      kind: 'appointment.requested',
      ...requestedText(visitOf(maxFollowUp, 'max', north.timezone), user('miaWalker').displayName),
      data: { petId: pet('max').id, appointmentId: maxFollowUp.id! },
      readAt: null,
      createdAt: addDays(now, -1),
    },
    {
      id: id('williamRequested'),
      clinicId: south.id,
      recipientUserId: user('williamClark').id,
      kind: 'appointment.requested',
      ...requestedText(visitOf(rockyRabiesAppt, 'rocky', south.timezone), user('noahReed').displayName),
      data: { petId: pet('rocky').id, appointmentId: rockyRabiesAppt.id! },
      readAt: null,
      createdAt: addDays(now, -1),
    },
    {
      id: id('miaVaccinationDue'),
      clinicId: north.id,
      recipientUserId: user('miaWalker').id,
      kind: 'vaccination.due',
      ...vaccinationDueText(pet('max').name, maxRabies.vaccine, maxRabies.nextDueAt),
      data: { petId: pet('max').id, recordId: maxRabies.id },
      dedupeKey: `vaccination.due:${maxRabies.id}`,
      readAt: null,
      createdAt: addDays(now, -2),
    },
    {
      id: id('noahVaccinationDue'),
      clinicId: south.id,
      recipientUserId: user('noahReed').id,
      kind: 'vaccination.due',
      ...vaccinationDueText(pet('rocky').name, rockyRabies.vaccine, rockyRabies.nextDueAt),
      data: { petId: pet('rocky').id, recordId: rockyRabies.id },
      dedupeKey: `vaccination.due:${rockyRabies.id}`,
      readAt: null,
      createdAt: addDays(now, -2),
    },
    {
      id: id('samNorthConfirmed'),
      clinicId: north.id,
      recipientUserId: user('samRiversNorth').id,
      kind: 'appointment.confirmed',
      ...confirmedText(
        pet('luna').name,
        formatWhen(lunaCheckup.startsAt, north.timezone),
        user('benCarter').displayName,
      ),
      data: { petId: pet('luna').id, appointmentId: lunaCheckup.id! },
      readAt: addDays(now, -3),
      createdAt: addDays(now, -4),
    },
    {
      id: id('samNorthReminder'),
      clinicId: north.id,
      recipientUserId: user('samRiversNorth').id,
      kind: 'appointment.reminder',
      ...reminderText(pet('luna').name, lunaCheckup.startsAt, addDays(now, -1), north.timezone),
      data: { petId: pet('luna').id, appointmentId: lunaCheckup.id! },
      dedupeKey: `appointment.reminder:${lunaCheckup.id}`,
      readAt: addDays(now, -1),
      createdAt: addDays(now, -1),
    },
    {
      id: id('miaCompleted'),
      clinicId: north.id,
      recipientUserId: user('miaWalker').id,
      kind: 'appointment.completed',
      ...completedText(pet('max').name, user('annJames').displayName),
      data: { petId: pet('max').id, appointmentId: maxEar.id! },
      readAt: addDays(now, -13),
      createdAt: addDays(now, -14),
    },
  ];
}
