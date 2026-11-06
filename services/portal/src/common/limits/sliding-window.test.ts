import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeRateLimitsRepository } from '../../../test/fakes/rate-limits.repository.js';
import { SlidingWindowCounter } from './sliding-window.js';
import { MINUTE_MS } from '../time.js';

describe('SlidingWindowCounter', () => {
  it('counts events per key inside the window only', async () => {
    const clock = new FakeClock();
    const counter = new SlidingWindowCounter('test', 10 * MINUTE_MS, new FakeRateLimitsRepository(), clock);
    await counter.add('a');
    clock.advance(6 * MINUTE_MS);
    await counter.add('a');
    await counter.add('b');
    expect(await counter.count('a')).toBe(2);
    clock.advance(5 * MINUTE_MS);
    expect(await counter.count('a')).toBe(1);
    expect(await counter.count('b')).toBe(1);
    await counter.reset('a');
    expect(await counter.count('a')).toBe(0);
    expect(await counter.count('b')).toBe(1);
  });

  it('keeps buckets apart in a shared store', async () => {
    const clock = new FakeClock();
    const store = new FakeRateLimitsRepository();
    const logins = new SlidingWindowCounter('login', MINUTE_MS, store, clock);
    const signups = new SlidingWindowCounter('signup', MINUTE_MS, store, clock);
    await logins.add('k');
    expect(await signups.count('k')).toBe(0);
    await signups.reset('k');
    expect(await logins.count('k')).toBe(1);
  });
});
