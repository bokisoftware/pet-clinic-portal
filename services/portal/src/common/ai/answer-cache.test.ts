import { describe, expect, it, vi } from 'vitest';
import { AnswerCache } from './answer-cache.js';

describe('AnswerCache', () => {
  it('answers a key from memory until it expires', async () => {
    const cache = new AnswerCache<string>({ ttlMs: 1000, maxEntries: 10 });
    const produce = vi.fn(async () => 'draft');
    expect(await cache.remember('a', 0, produce)).toBe('draft');
    expect(await cache.remember('a', 999, produce)).toBe('draft');
    expect(produce).toHaveBeenCalledTimes(1);
    await cache.remember('a', 1000, produce);
    expect(produce).toHaveBeenCalledTimes(2);
  });

  it('forgets a failed answer so the next call asks again', async () => {
    const cache = new AnswerCache<string>({ ttlMs: 1000, maxEntries: 10 });
    await expect(cache.remember('a', 0, () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(await cache.remember('a', 1, async () => 'second')).toBe('second');
  });

  it('drops the oldest keys beyond the limit and the other keys of one subject', async () => {
    const cache = new AnswerCache<string>({ ttlMs: 1000, maxEntries: 2 });
    const produce = vi.fn(async () => 'x');
    await cache.remember('pet1:a', 0, produce);
    await cache.remember('pet1:b', 0, produce);
    await cache.remember('pet2:a', 0, produce);
    await cache.remember('pet1:a', 0, produce);
    expect(produce).toHaveBeenCalledTimes(4);
    cache.forgetOthers('pet1:', 'pet1:a');
    await cache.remember('pet2:a', 0, produce);
    await cache.remember('pet1:a', 0, produce);
    expect(produce).toHaveBeenCalledTimes(4);
    cache.forgetOthers('pet2:', 'pet2:b');
    await cache.remember('pet2:a', 0, produce);
    expect(produce).toHaveBeenCalledTimes(5);
  });
});
