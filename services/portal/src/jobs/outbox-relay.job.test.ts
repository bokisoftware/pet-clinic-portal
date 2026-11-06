import { describe, expect, it, vi } from 'vitest';
import type { EventPublisher, OutgoingMessage } from '../common/events/kafka.js';
import { reconnectDelay } from '../common/events/kafka.js';
import type { OutboxEvent, OutboxRepo } from '../features/platform-events/outbox.repository.js';
import { OutboxRelay } from './outbox-relay.job.js';

function event(n: number): OutboxEvent {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    sequence: n,
    topic: n % 2 === 0 ? 'petportal.records' : 'petportal.appointments',
    messageKey: `key-${n}`,
    envelope: {
      specversion: '1.0',
      id: `e-${n}`,
      source: '/petportal/api',
      type: 'petportal.record.created.v1',
      time: '2026-10-31T00:00:00.000Z',
      subject: `key-${n}`,
      datacontenttype: 'application/json',
      data: { n },
    },
    traceparent: n === 1 ? '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' : null,
    createdAt: new Date(),
    publishedAt: null,
    attempts: 0,
    lastError: null,
    deadAt: null,
  };
}

class MemoryOutbox implements OutboxRepo {
  pending: OutboxEvent[];
  failures: string[] = [];
  constructor(count: number) {
    this.pending = Array.from({ length: count }, (_, i) => event(i + 1));
  }
  async publishPending(limit: number, publish: (events: OutboxEvent[]) => Promise<void>) {
    const batch = this.pending.slice(0, limit);
    if (batch.length === 0) return { published: 0 };
    try {
      await publish(batch);
    } catch (error) {
      this.failures.push(error instanceof Error ? error.message : String(error));
      throw error;
    }
    this.pending = this.pending.slice(batch.length);
    return { published: batch.length };
  }
  async deleteHistory() {
    return { published: 0, consumed: 0 };
  }
  async countPending() {
    return this.pending.length;
  }
}

class MemoryPublisher implements EventPublisher {
  sent: OutgoingMessage[][] = [];
  failNext = 0;
  async publish(messages: OutgoingMessage[]) {
    if (this.failNext > 0) {
      this.failNext -= 1;
      throw new Error('broker down');
    }
    this.sent.push(messages);
  }
}

const silent = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

describe('OutboxRelay', () => {
  it('drains every pending event in sequence order, in batches, with the envelope as the value', async () => {
    const outbox = new MemoryOutbox(5);
    const publisher = new MemoryPublisher();
    const relay = new OutboxRelay(outbox, publisher, silent, { pollMs: 10, batchSize: 2 });
    expect(await relay.drainOnce()).toBe(5);
    expect(publisher.sent.map((batch) => batch.length)).toEqual([2, 2, 1]);
    const first = publisher.sent[0]?.[0];
    expect(first).toMatchObject({
      topic: 'petportal.appointments',
      key: 'key-1',
      traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
    });
    expect(publisher.sent[0]?.[1]?.traceparent).toBeNull();
    expect(JSON.parse(first?.value ?? '{}')).toMatchObject({ id: 'e-1', data: { n: 1 } });
    expect(await outbox.countPending()).toBe(0);
  });

  it('keeps events when publishing fails, records the error and retries with backoff', async () => {
    vi.useFakeTimers();
    const outbox = new MemoryOutbox(3);
    const publisher = new MemoryPublisher();
    publisher.failNext = 1;
    const relay = new OutboxRelay(outbox, publisher, silent, { pollMs: 100, batchSize: 10 });
    relay.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(outbox.failures).toEqual(['broker down']);
    expect(await outbox.countPending()).toBe(3);
    await vi.advanceTimersByTimeAsync(200);
    expect(await outbox.countPending()).toBe(0);
    relay.stop();
    vi.useRealTimers();
  });

  it('survives the database going away mid-poll and resumes when it is back', async () => {
    vi.useFakeTimers();
    const outbox = new MemoryOutbox(2);
    let down = 2;
    const real = outbox.publishPending.bind(outbox);
    outbox.publishPending = async (limit, publish) => {
      if (down > 0) {
        down -= 1;
        throw Object.assign(new Error('terminating connection due to administrator command'), {
          code: '57P01',
        });
      }
      return real(limit, publish);
    };
    const warn = vi.fn();
    const relay = new OutboxRelay(
      outbox,
      new MemoryPublisher(),
      { ...silent, warn },
      { pollMs: 100, batchSize: 10 },
    );
    relay.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(warn).toHaveBeenCalledWith(
      { err: 'terminating connection due to administrator command', failures: 1 },
      'outbox relay failed; retrying',
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(await outbox.countPending()).toBe(0);
    relay.stop();
    vi.useRealTimers();
  });

  it('backs off up to thirty seconds between reconnects', () => {
    expect(reconnectDelay(0)).toBe(1000);
    expect(reconnectDelay(3)).toBe(10_000);
    expect(reconnectDelay(99)).toBe(30_000);
  });
});
