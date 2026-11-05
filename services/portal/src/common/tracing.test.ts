import { describe, expect, it } from 'vitest';
import { consumeWithTrace } from './tracing.js';

const TRACEPARENT = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';

describe('consumeWithTrace', () => {
  it('runs the handler and passes its result through, with or without an incoming trace', async () => {
    expect(await consumeWithTrace('topic process', TRACEPARENT, { topic: 't' }, async () => 'done')).toBe(
      'done',
    );
    expect(await consumeWithTrace('topic process', undefined, {}, async () => 3)).toBe(3);
  });

  it('rethrows what the handler throws so the consumer can retry', async () => {
    await expect(
      consumeWithTrace('topic process', undefined, {}, async () => {
        throw new Error('handler failed');
      }),
    ).rejects.toThrow('handler failed');
  });
});
