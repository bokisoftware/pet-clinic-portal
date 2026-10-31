import type { EventsConfig } from '../common/config.js'
import { KafkaEventBus, reconnectDelay, type EventBusLogger, type TopicSpec } from '../common/events/kafka.js'
import type { OutboxRepo } from '../domain/repositories/outbox.repository.js'
import type { PlatformEventsService } from '../services/platform-events.service.js'
import { OutboxRelay } from './outbox-relay.job.js'

export const PRODUCED_TOPICS: TopicSpec[] = [
  { topic: 'petportal.appointments', partitions: 3 },
  { topic: 'petportal.records', partitions: 3 },
]
export const CONSUMED_TOPICS = ['petportal.billing', 'petportal.insights']
export const CONSUMER_GROUP = 'api'

export type EventPlatformDeps = { outbox: OutboxRepo; platformEvents: PlatformEventsService }

export function startEventPlatform(
  deps: EventPlatformDeps,
  config: EventsConfig,
  log: EventBusLogger,
): () => void {
  const bus = new KafkaEventBus(config.brokers, 'petportal-api', log)
  const relay = new OutboxRelay(deps.outbox, bus, log, {
    pollMs: config.outboxPollMs,
    batchSize: config.outboxBatchSize,
  })
  let stopped = false
  let retry: NodeJS.Timeout | undefined

  async function connect(attempt: number): Promise<void> {
    if (stopped) return
    try {
      await bus.ensureTopics([
        ...PRODUCED_TOPICS,
        ...CONSUMED_TOPICS.map((topic) => ({ topic, partitions: 3 })),
      ])
      relay.start()
      await bus.subscribe(CONSUMER_GROUP, CONSUMED_TOPICS, async (message) => {
        const outcome = await deps.platformEvents.handle(message.value)
        if (outcome === 'invalid')
          log.warn({ topic: message.topic, key: message.key }, 'invalid platform event')
      })
      log.info({ brokers: config.brokers }, 'event platform started')
    } catch (error) {
      const delay = reconnectDelay(attempt)
      log.warn(
        { err: error instanceof Error ? error.message : String(error), retryInMs: delay },
        'kafka unavailable',
      )
      retry = setTimeout(() => void connect(attempt + 1), delay)
    }
  }

  void connect(0)
  return () => {
    stopped = true
    if (retry) clearTimeout(retry)
    relay.stop()
    void bus.disconnect()
  }
}
