import { errorMessage } from '../common/http/errors.js';
import { isTransientKafkaError, type EventBusLogger, type EventPublisher } from '../common/events/kafka.js';
import type { OutboxRepo } from '../features/platform-events/outbox.repository.js';

export type OutboxRelayOptions = { pollMs: number; batchSize: number };

export class OutboxRelay {
  private timer: NodeJS.Timeout | undefined;
  private stopped = false;
  private failures = 0;

  constructor(
    private readonly outbox: OutboxRepo,
    private readonly publisher: EventPublisher,
    private readonly log: EventBusLogger,
    private readonly options: OutboxRelayOptions,
  ) {}

  start(): void {
    if (this.timer && !this.stopped) return;
    this.stopped = false;
    this.schedule(0);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }

  async drainOnce(): Promise<number> {
    let total = 0;
    for (;;) {
      const { published } = await this.outbox.publishPending(
        this.options.batchSize,
        async (events) => {
          await this.publisher.publish(
            events.map((event) => ({
              topic: event.topic,
              key: event.messageKey,
              value: JSON.stringify(event.envelope),
              traceparent: event.traceparent,
            })),
          );
        },
        isTransientKafkaError,
      );
      total += published;
      if (published < this.options.batchSize) return total;
    }
  }

  private schedule(delayMs: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => void this.tick(), delayMs);
  }

  private async tick(): Promise<void> {
    try {
      const published = await this.drainOnce();
      if (published > 0) this.log.info({ published }, 'outbox events published');
      this.failures = 0;
      this.schedule(this.options.pollMs);
    } catch (error) {
      this.failures += 1;
      const message = errorMessage(error);
      this.log.warn({ err: message, failures: this.failures }, 'outbox relay failed; retrying');
      this.schedule(Math.min(this.options.pollMs * 2 ** this.failures, 30_000));
    }
  }
}
