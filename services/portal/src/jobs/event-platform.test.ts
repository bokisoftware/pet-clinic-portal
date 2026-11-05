import { describe, expect, it, vi } from 'vitest';
import type { IncomingMessage } from '../common/events/kafka.js';
import { MAX_HANDLER_ATTEMPTS, poisonGuard } from './event-platform.js';

const message = (offset: string): IncomingMessage => ({
  topic: 'petportal.billing',
  partition: 0,
  offset,
  key: null,
  value: '{}',
  traceparent: undefined,
});

const logger = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

describe('poisonGuard', () => {
  it('lets a failing message be retried, then skips it after the last attempt', async () => {
    const log = logger();
    const handle = vi.fn(async () => {
      throw new Error('cannot handle');
    });
    const guarded = poisonGuard(log, handle);
    for (let attempt = 1; attempt < MAX_HANDLER_ATTEMPTS; attempt++)
      await expect(guarded(message('7'))).rejects.toThrow('cannot handle');
    await expect(guarded(message('7'))).resolves.toBeUndefined();
    expect(handle).toHaveBeenCalledTimes(MAX_HANDLER_ATTEMPTS);
    expect(log.warn).toHaveBeenCalledTimes(MAX_HANDLER_ATTEMPTS - 1);
    expect(log.error).toHaveBeenCalledWith(
      expect.objectContaining({ offset: '7', attempts: MAX_HANDLER_ATTEMPTS }),
      'platform event skipped',
    );
  });

  it('counts attempts per message and forgets them once the message goes through', async () => {
    const log = logger();
    let failNext = true;
    const guarded = poisonGuard(log, async () => {
      if (failNext) throw new Error('flaky');
    });
    await expect(guarded(message('1'))).rejects.toThrow('flaky');
    failNext = false;
    await guarded(message('1'));
    failNext = true;
    for (let attempt = 1; attempt < MAX_HANDLER_ATTEMPTS; attempt++)
      await expect(guarded(message('1'))).rejects.toThrow('flaky');
    expect(log.error).not.toHaveBeenCalled();
  });
});
