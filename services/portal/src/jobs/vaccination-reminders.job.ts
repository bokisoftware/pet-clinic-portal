import type { Config } from '../common/config.js';
import { formatDay } from '../common/notify-text.js';
import { addDays, utcDateIso, type Clock } from '../common/time.js';
import type { RecordsRepo } from '../features/records/records.repository.js';
import type { NotificationsService } from '../features/notifications/notifications.service.js';

export type JobResult = { created: number; candidates: number };

export type VaccinationRemindersDeps = {
  records: Pick<RecordsRepo, 'findVaccinationsDueAllClinics'>;
  notifications: Pick<NotificationsService, 'notify'>;
  clock: Clock;
  config: Pick<Config, 'vaccinationReminderDays'>;
};

export async function runVaccinationReminders(deps: VaccinationRemindersDeps): Promise<JobResult> {
  const now = deps.clock.now();
  const from = utcDateIso(now);
  const to = utcDateIso(addDays(now, deps.config.vaccinationReminderDays));
  const due = await deps.records.findVaccinationsDueAllClinics(from, to);
  let created = 0;
  for (const d of due) {
    const result = await deps.notifications.notify({
      clinicId: d.clinicId,
      recipientUserId: d.ownerUserId,
      kind: 'vaccination.due',
      title: `${d.petName}: ${d.vaccine} due on ${formatDay(d.nextDueAt)}`,
      body: `${d.petName}'s ${d.vaccine} vaccination is due soon. Book a visit to keep it up to date.`,
      data: { petId: d.petId, recordId: d.recordId },
      dedupeKey: `vaccination.due:${d.recordId}`,
    });
    if (result) created++;
  }
  return { created, candidates: due.length };
}
