import { pino } from 'pino';
import { NotificationsService } from '../../src/features/notifications/notifications.service.js';
import { FakeClock } from './clock.js';
import { FakeNotificationsRepository } from './notifications.repository.js';
import { FakePublisher } from './publisher.js';

export function fakeNotifications(clock: FakeClock = new FakeClock()) {
  const repo = new FakeNotificationsRepository();
  const publisher = new FakePublisher();
  const service = new NotificationsService(repo, publisher, clock, pino({ level: 'silent' }));
  return { repo, publisher, service };
}
