import type { Config } from '../common/config.js';
import { reminderText } from '../domain/notify-text.js';
import { addHours, type Clock } from '../common/time.js';
import type { AppointmentsRepo } from '../features/appointments/appointments.repository.js';
import type { NotificationsService } from '../features/notifications/notifications.service.js';
import type { JobResult } from './vaccination-reminders.job.js';

export type AppointmentRemindersDeps = {
  appointments: Pick<AppointmentsRepo, 'findConfirmedStartingAllClinics'>;
  notifications: Pick<NotificationsService, 'notify'>;
  clock: Clock;
  config: Pick<Config, 'appointmentReminderHours'>;
};

export async function runAppointmentReminders(deps: AppointmentRemindersDeps): Promise<JobResult> {
  const now = deps.clock.now();
  const upcoming = await deps.appointments.findConfirmedStartingAllClinics(
    now,
    addHours(now, deps.config.appointmentReminderHours),
  );
  let created = 0;
  for (const appointment of upcoming) {
    const result = await deps.notifications.notify({
      clinicId: appointment.clinicId,
      recipientUserId: appointment.ownerUserId,
      kind: 'appointment.reminder',
      ...reminderText(appointment.petName, appointment.startsAt, now, appointment.timezone),
      data: { petId: appointment.petId, appointmentId: appointment.appointmentId },
      dedupeKey: `appointment.reminder:${appointment.appointmentId}`,
    });
    if (result) created++;
  }
  return { created, candidates: upcoming.length };
}
