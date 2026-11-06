import cron, { type ScheduledTask } from 'node-cron';
import type { Config } from '../common/config.js';
import { DAY_MS, type Clock } from '../common/time.js';
import type { AppointmentsRepo } from '../features/appointments/appointments.repository.js';
import type { OutboxRepo } from '../features/platform-events/outbox.repository.js';
import type { RateLimitsRepo } from '../features/auth/rate-limits.repository.js';
import type { RecordsRepo } from '../features/records/records.repository.js';
import { FAILED_LOGIN_WINDOW_MS, SIGNUP_WINDOW_MS } from '../features/auth/auth.service.js';
import type { NotificationsService } from '../features/notifications/notifications.service.js';
import { runAppointmentReminders } from './appointment-reminders.job.js';
import { runVaccinationReminders } from './vaccination-reminders.job.js';

export type SchedulerDeps = {
  records: RecordsRepo;
  appointments: AppointmentsRepo;
  outbox: OutboxRepo;
  rateLimits: RateLimitsRepo;
  notifications: NotificationsService;
  clock: Clock;
};

export type JobLogger = {
  info: (obj: object, msg?: string) => void;
  error: (obj: object, msg?: string) => void;
};

export type JobName =
  'vaccination-reminders' | 'appointment-reminders' | 'event-retention' | 'rate-limit-retention';

export const JOB_NAMES: JobName[] = [
  'vaccination-reminders',
  'appointment-reminders',
  'event-retention',
  'rate-limit-retention',
];

export const EVENT_RETENTION_MS = 7 * DAY_MS;
export const RATE_LIMIT_RETENTION_MS = Math.max(FAILED_LOGIN_WINDOW_MS, SIGNUP_WINDOW_MS);

export const JOB_SCHEDULES: Record<JobName, string> = {
  'vaccination-reminders': '0 * * * *',
  'appointment-reminders': '*/15 * * * *',
  'event-retention': '30 3 * * *',
  'rate-limit-retention': '*/10 * * * *',
};

export async function runJob(name: JobName, deps: SchedulerDeps, config: Config) {
  if (name === 'event-retention') {
    const removed = await deps.outbox.deleteHistory(
      new Date(deps.clock.now().getTime() - EVENT_RETENTION_MS),
    );
    return { created: 0, candidates: removed.published + removed.consumed };
  }
  if (name === 'rate-limit-retention') {
    const removed = await deps.rateLimits.deleteBefore(
      new Date(deps.clock.now().getTime() - RATE_LIMIT_RETENTION_MS),
    );
    return { created: 0, candidates: removed };
  }
  if (name === 'vaccination-reminders') {
    return runVaccinationReminders({
      records: deps.records,
      notifications: deps.notifications,
      clock: deps.clock,
      config,
    });
  }
  return runAppointmentReminders({
    appointments: deps.appointments,
    notifications: deps.notifications,
    clock: deps.clock,
    config,
  });
}

export async function runScheduled(name: JobName, run: () => Promise<object>, log: JobLogger): Promise<void> {
  try {
    log.info({ job: name, ...(await run()) }, 'job finished');
  } catch (err) {
    log.error({ err, job: name }, 'job failed; it runs again at its next scheduled time');
  }
}

export function startScheduler(deps: SchedulerDeps, config: Config, log: JobLogger): () => void {
  const tasks: ScheduledTask[] = [];
  for (const name of JOB_NAMES) {
    const task = cron.schedule(JOB_SCHEDULES[name], () => {
      void runScheduled(name, () => runJob(name, deps, config), log);
    });
    tasks.push(task);
  }
  log.info({ jobs: JOB_NAMES }, 'scheduler started');
  return () => {
    for (const t of tasks) void t.stop();
  };
}
