import type { EventsConfig } from '../common/config.js';
import { errorMessage } from '../common/http/errors.js';
import {
  KafkaEventBus,
  reconnectDelay,
  type EventBusLogger,
  type IncomingMessage,
  type MessageHandler,
  type TopicSpec,
} from '../common/events/kafka.js';
import { consumeWithTrace } from '../common/observability/tracing.js';
import type { OutboxRepo } from '../features/platform-events/outbox.repository.js';
import type { PlatformEventsService } from '../features/platform-events/platform-events.service.js';
import { OutboxRelay } from './outbox-relay.job.js';

const TOPIC_PARTITIONS = 3;

export const PRODUCED_TOPICS: TopicSpec[] = [
  { topic: 'petportal.appointments', partitions: TOPIC_PARTITIONS },
  { topic: 'petportal.records', partitions: TOPIC_PARTITIONS },
  { topic: 'petportal.pets', partitions: TOPIC_PARTITIONS },
  { topic: 'petportal.messages', partitions: TOPIC_PARTITIONS },
  { topic: 'petportal.notifications', partitions: TOPIC_PARTITIONS },
];
export const CONSUMED_TOPICS = ['petportal.billing', 'petportal.insights', 'petportal.campaigns'];
export const CONSUMER_GROUP = 'api';

export type EventPlatformDeps = { outbox: OutboxRepo; platformEvents: PlatformEventsService };

export const MAX_HANDLER_ATTEMPTS = 5;

export function poisonGuard(log: EventBusLogger, handle: MessageHandler): MessageHandler {
  const failures = new Map<string, number>();
  return async (message: IncomingMessage): Promise<void> => {
    const key = `${message.topic}:${message.partition}:${message.offset}`;
    try {
      await handle(message);
      failures.delete(key);
    } catch (error) {
      const attempts = (failures.get(key) ?? 0) + 1;
      const err = errorMessage(error);
      if (attempts >= MAX_HANDLER_ATTEMPTS) {
        failures.delete(key);
        log.error({ err, topic: message.topic, offset: message.offset, attempts }, 'platform event skipped');
        return;
      }
      failures.set(key, attempts);
      log.warn(
        { err, topic: message.topic, offset: message.offset, attempts },
        'platform event failed; retrying',
      );
      throw error;
    }
  };
}

export function startEventPlatform(
  deps: EventPlatformDeps,
  config: EventsConfig,
  log: EventBusLogger,
): () => void {
  const bus = new KafkaEventBus(config.brokers, 'petportal-api', log);
  const relay = new OutboxRelay(deps.outbox, bus, log, {
    pollMs: config.outboxPollMs,
    batchSize: config.outboxBatchSize,
  });
  let stopped = false;
  let retry: NodeJS.Timeout | undefined;

  async function connect(attempt: number): Promise<void> {
    if (stopped) return;
    try {
      await bus.ensureTopics([
        ...PRODUCED_TOPICS,
        ...CONSUMED_TOPICS.map((topic) => ({ topic, partitions: TOPIC_PARTITIONS })),
      ]);
      relay.start();
      await bus.subscribe(
        CONSUMER_GROUP,
        CONSUMED_TOPICS,
        poisonGuard(log, async (message) =>
          consumeWithTrace(
            `${message.topic} process`,
            message.traceparent,
            { 'messaging.system': 'kafka', 'messaging.destination.name': message.topic },
            async () => {
              const outcome = await deps.platformEvents.handle(message.value);
              if (outcome === 'invalid')
                log.warn({ topic: message.topic, key: message.key }, 'invalid platform event');
            },
          ),
        ),
      );
      log.info({ brokers: config.brokers }, 'event platform started');
    } catch (error) {
      const delay = reconnectDelay(attempt);
      log.warn({ err: errorMessage(error), retryInMs: delay }, 'kafka unavailable');
      retry = setTimeout(() => void connect(attempt + 1), delay);
    }
  }

  relay.start();
  void connect(0);
  return () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    relay.stop();
    void bus.disconnect();
  };
}
