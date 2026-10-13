import { pino } from 'pino'
import { FakeNotificationsRepository } from './notifications.repository.js'
import { FakePublisher } from './publisher.js'
import { FakeClock } from './clock.js'
import { NotificationsService } from '../../src/services/notifications.service.js'

/** A real NotificationsService over fakes, so emitting services can be asserted on recipient and kind. */
export function fakeNotifications(clock: FakeClock = new FakeClock()) {
  const repo = new FakeNotificationsRepository()
  const publisher = new FakePublisher()
  const service = new NotificationsService(repo, publisher, clock, pino({ level: 'silent' }))
  return { repo, publisher, service }
}
