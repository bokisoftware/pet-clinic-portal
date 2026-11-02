import { describe, expect, it, vi } from 'vitest';
import { runScheduled } from './scheduler.js';

describe('runScheduled', () => {
  it('logs a failed run instead of rejecting, so the next tick runs again', async () => {
    const log = { info: vi.fn(), error: vi.fn() };
    let calls = 0;
    const run = async () => {
      calls += 1;
      if (calls === 1) throw new Error('terminating connection due to administrator command');
      return { created: 0, candidates: 2 };
    };
    await expect(runScheduled('rate-limit-retention', run, log)).resolves.toBeUndefined();
    expect(log.error).toHaveBeenCalledWith(
      expect.objectContaining({ job: 'rate-limit-retention' }),
      'job failed; it runs again at its next scheduled time',
    );
    await runScheduled('rate-limit-retention', run, log);
    expect(log.info).toHaveBeenCalledWith(
      { job: 'rate-limit-retention', created: 0, candidates: 2 },
      'job finished',
    );
  });
});
