import type { Config } from '../common/config.js'
import { addHours, zonedDateIso, zonedTimeHm, type Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { NotificationsService } from '../services/notifications.service.js'
import type { JobResult } from './vaccination-reminders.job.js'

export type AppointmentRemindersDeps = {
  appointments: Pick<AppointmentsRepo, 'findConfirmedStartingAllClinics'>
  notifications: Pick<NotificationsService, 'notify'>
  clock: Clock
  config: Pick<Config, 'appointmentReminderHours'>
}

/** "today" / "tomorrow" / the date, in the clinic's zone. */
export function relativeDay(startsAt: Date, now: Date, timeZone: string): string {
  const day = zonedDateIso(startsAt, timeZone)
  const today = zonedDateIso(now, timeZone)
  const tomorrow = zonedDateIso(addHours(now, 24), timeZone)
  if (day === today) return 'today'
  if (day === tomorrow) return 'tomorrow'
  return `on ${day}`
}

/**
 * Every 15 minutes (section 12.6): confirmed appointments with starts_at in [now, now + APPOINTMENT_REMINDER_HOURS)
 * → `appointment.reminder` to the owner with dedupe key `appointment.reminder:{appointmentId}`.
 */
export async function runAppointmentReminders(deps: AppointmentRemindersDeps): Promise<JobResult> {
  const now = deps.clock.now()
  const upcoming = await deps.appointments.findConfirmedStartingAllClinics(
    now,
    addHours(now, deps.config.appointmentReminderHours),
  )
  let created = 0
  for (const a of upcoming) {
    const result = await deps.notifications.notify({
      clinicId: a.clinicId,
      recipientUserId: a.ownerUserId,
      kind: 'appointment.reminder',
      title: `Reminder: ${a.petName} ${relativeDay(a.startsAt, now, a.timezone)} at ${zonedTimeHm(a.startsAt, a.timezone)}`,
      body: `Your appointment for ${a.petName} is coming up. See you soon.`,
      data: { petId: a.petId, appointmentId: a.appointmentId },
      dedupeKey: `appointment.reminder:${a.appointmentId}`,
    })
    if (result) created++
  }
  return { created, candidates: upcoming.length }
}
