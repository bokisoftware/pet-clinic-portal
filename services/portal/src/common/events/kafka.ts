import { CompressionTypes, Kafka, logLevel, Partitioners, type Consumer, type Producer } from 'kafkajs';
import type { Logger } from '../observability/logger.js';

export type OutgoingMessage = { topic: string; key: string; value: string; traceparent?: string | null };
export type IncomingMessage = {
  topic: string;
  partition: number;
  offset: string;
  key: string | null;
  value: string;
  traceparent: string | undefined;
};
export type MessageHandler = (message: IncomingMessage) => Promise<void>;

export type EventBusLogger = Pick<Logger, 'info' | 'warn' | 'error'>;

export interface EventPublisher {
  publish(messages: OutgoingMessage[]): Promise<void>;
}

export type TopicSpec = { topic: string; partitions: number };

const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10_000, 30_000];

export function reconnectDelay(attempt: number): number {
  return RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)] ?? 30_000;
}

export class KafkaEventBus implements EventPublisher {
  private readonly kafka: Kafka;
  private producer: Producer | undefined;
  private readonly consumers: Consumer[] = [];

  constructor(
    brokers: string[],
    clientId: string,
    private readonly log: EventBusLogger,
  ) {
    this.kafka = new Kafka({ clientId, brokers, logLevel: logLevel.NOTHING, retry: { retries: 5 } });
  }

  async ensureTopics(topics: TopicSpec[]): Promise<void> {
    const admin = this.kafka.admin();
    await admin.connect();
    try {
      const existing = new Set(await admin.listTopics());
      const missing = topics.filter((spec) => !existing.has(spec.topic));
      if (missing.length > 0)
        await admin.createTopics({
          waitForLeaders: true,
          topics: missing.map((spec) => ({
            topic: spec.topic,
            numPartitions: spec.partitions,
            replicationFactor: 1,
          })),
        });
    } finally {
      await admin.disconnect();
    }
  }

  async publish(messages: OutgoingMessage[]): Promise<void> {
    if (messages.length === 0) return;
    const producer = await this.connectedProducer();
    const byTopic = new Map<string, { key: string; value: string; headers?: Record<string, string> }[]>();
    for (const message of messages) {
      const list = byTopic.get(message.topic) ?? [];
      list.push(
        message.traceparent
          ? { key: message.key, value: message.value, headers: { traceparent: message.traceparent } }
          : { key: message.key, value: message.value },
      );
      byTopic.set(message.topic, list);
    }
    await producer.sendBatch({
      acks: -1,
      compression: CompressionTypes.GZIP,
      topicMessages: [...byTopic].map(([topic, list]) => ({ topic, messages: list })),
    });
  }

  async subscribe(groupId: string, topics: string[], handler: MessageHandler): Promise<void> {
    const consumer = this.kafka.consumer({ groupId });
    try {
      await consumer.connect();
      await consumer.subscribe({ topics, fromBeginning: true });
      await consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          if (message.value === null) return;
          await handler({
            topic,
            partition,
            offset: message.offset,
            key: message.key?.toString() ?? null,
            value: message.value.toString(),
            traceparent: message.headers?.['traceparent']?.toString(),
          });
        },
      });
      this.consumers.push(consumer);
    } catch (error) {
      await consumer.disconnect().catch(() => undefined);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await Promise.allSettled([
      ...this.consumers.map((consumer) => consumer.disconnect()),
      this.producer?.disconnect() ?? Promise.resolve(),
    ]);
  }

  private async connectedProducer(): Promise<Producer> {
    if (this.producer) return this.producer;
    const producer = this.kafka.producer({
      maxInFlightRequests: 1,
      createPartitioner: Partitioners.DefaultPartitioner,
    });
    await producer.connect();
    this.producer = producer;
    this.log.info({}, 'kafka producer connected');
    return producer;
  }
}

const TRANSIENT_KAFKA_ERRORS = new Set([
  'KafkaJSConnectionError',
  'KafkaJSConnectionClosedError',
  'KafkaJSRequestTimeoutError',
  'KafkaJSBrokerNotFound',
  'KafkaJSLockTimeout',
  'KafkaJSNumberOfRetriesExceeded',
]);

export function isTransientKafkaError(error: unknown): boolean {
  let cursor: unknown = error;
  while (cursor instanceof Error) {
    if (TRANSIENT_KAFKA_ERRORS.has(cursor.name)) return true;
    if ('retriable' in cursor && cursor.retriable === true) return true;
    cursor = 'cause' in cursor ? cursor.cause : undefined;
  }
  return false;
}
