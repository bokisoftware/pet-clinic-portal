import cron, { type ScheduledTask } from 'node-cron'
import type { Config } from '../common/config.js'
import type { Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { OutboxRepo } from '../domain/repositories/outbox.repository.js'
import type { RecordsRepo } from '../domain/repositories/records.repository.js'
import type { NotificationsService } from '../services/notifications.service.js'
import { runAppointmentReminders } from './appointment-reminders.job.js'
import { runVaccinationReminders } from './vaccination-reminders.job.js'

export type SchedulerDeps = {
  records: RecordsRepo
  appointments: AppointmentsRepo
  outbox: OutboxRepo
  notifications: NotificationsService
  clock: Clock
}

export type JobLogger = {
  info: (obj: object, msg?: string) => void
  error: (obj: object, msg?: string) => void
}

export type JobName = 'vaccination-reminders' | 'appointment-reminders' | 'event-retention'

export const JOB_NAMES: JobName[] = ['vaccination-reminders', 'appointment-reminders', 'event-retention']

export const EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000

export const JOB_SCHEDULES: Record<JobName, string> = {
  'vaccination-reminders': '0 * * * *',
  'appointment-reminders': '*/15 * * * *',
  'event-retention': '30 3 * * *',
}

export async function runJob(name: JobName, deps: SchedulerDeps, config: Config) {
  if (name === 'event-retention') {
    const removed = await deps.outbox.deleteHistory(new Date(deps.clock.now().getTime() - EVENT_RETENTION_MS))
    return { created: 0, candidates: removed.published + removed.consumed }
  }
  if (name === 'vaccination-reminders') {
    return runVaccinationReminders({
      records: deps.records,
      notifications: deps.notifications,
      clock: deps.clock,
      config,
    })
  }
  return runAppointmentReminders({
    appointments: deps.appointments,
    notifications: deps.notifications,
    clock: deps.clock,
    config,
  })
}

export function startScheduler(deps: SchedulerDeps, config: Config, log: JobLogger): () => void {
  const tasks: ScheduledTask[] = []
  for (const name of JOB_NAMES) {
    const task = cron.schedule(JOB_SCHEDULES[name], () => {
      runJob(name, deps, config)
        .then((result) => log.info({ job: name, ...result }, 'job finished'))
        .catch((err: unknown) => log.error({ err, job: name }, 'job failed'))
    })
    tasks.push(task)
  }
  log.info({ jobs: JOB_NAMES }, 'scheduler started')
  return () => {
    for (const t of tasks) void t.stop()
  }
}
