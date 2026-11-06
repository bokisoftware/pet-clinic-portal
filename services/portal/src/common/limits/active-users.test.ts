import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { ACTIVE_USER_TTL_MS, ActiveUsers } from './active-users.js';

describe('ActiveUsers', () => {
  it('caches a lookup for the TTL, then asks again', async () => {
    const clock = new FakeClock(new Date('2026-10-30T10:00:00.000Z'));
    let version: number | null = 0;
    let lookups = 0;
    const users = new ActiveUsers(async () => {
      lookups += 1;
      return version;
    }, clock);
    expect(await users.isActive('u1')).toBe(true);
    version = null;
    expect(await users.isActive('u1')).toBe(true);
    clock.advance(ACTIVE_USER_TTL_MS);
    expect(await users.isActive('u1')).toBe(false);
    expect(lookups).toBe(2);
  });

  it('treats a token from before a password change as signed out', async () => {
    const clock = new FakeClock(new Date('2026-10-30T10:00:00.000Z'));
    const users = new ActiveUsers(async () => 2, clock);
    expect(await users.isActive('u1', 1)).toBe(false);
    expect(await users.isActive('u1', 2)).toBe(true);
    expect(await users.isActive('u1')).toBe(false);
  });

  it('forgets a user so the next check asks again', async () => {
    const clock = new FakeClock(new Date('2026-10-30T10:00:00.000Z'));
    let version = 0;
    const users = new ActiveUsers(async () => version, clock);
    expect(await users.isActive('u1', 0)).toBe(true);
    version = 1;
    users.forget('u1');
    expect(await users.isActive('u1', 0)).toBe(false);
  });
});
