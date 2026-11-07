import type { Config } from '../common/config.js';
import { vaccinationDueText } from '../common/notify-text.js';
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
  for (const vaccination of due) {
    const result = await deps.notifications.notify({
      clinicId: vaccination.clinicId,
      recipientUserId: vaccination.ownerUserId,
      kind: 'vaccination.due',
      ...vaccinationDueText(vaccination.petName, vaccination.vaccine, vaccination.nextDueAt),
      data: { petId: vaccination.petId, recordId: vaccination.recordId },
      dedupeKey: `vaccination.due:${vaccination.recordId}`,
    });
    if (result) created++;
  }
  return { created, candidates: due.length };
}
