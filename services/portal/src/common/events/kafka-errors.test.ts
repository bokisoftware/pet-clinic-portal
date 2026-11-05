import { describe, expect, it } from 'vitest';
import { isTransientKafkaError } from './kafka.js';

function named(name: string, extra: Record<string, unknown> = {}): Error {
  return Object.assign(new Error(name), { name }, extra);
}

describe('isTransientKafkaError', () => {
  it('treats broker and network failures as transient', () => {
    expect(isTransientKafkaError(named('KafkaJSConnectionError'))).toBe(true);
    expect(isTransientKafkaError(named('KafkaJSProtocolError', { retriable: true }))).toBe(true);
    expect(isTransientKafkaError(named('Wrapper', { cause: named('KafkaJSRequestTimeoutError') }))).toBe(
      true,
    );
  });

  it('treats a rejected message as permanent', () => {
    expect(isTransientKafkaError(named('KafkaJSProtocolError', { retriable: false }))).toBe(false);
    expect(isTransientKafkaError(new Error('message too large'))).toBe(false);
    expect(isTransientKafkaError('not an error')).toBe(false);
  });
});
