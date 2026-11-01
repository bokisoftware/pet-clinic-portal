import { describe, expect, it } from 'vitest'
import { FakeClock } from '../../test/fakes/clock.js'
import { SlidingWindowCounter } from './sliding-window.js'
import { MINUTE_MS } from './time.js'

describe('SlidingWindowCounter', () => {
  it('counts events per key inside the window only', () => {
    const clock = new FakeClock()
    const counter = new SlidingWindowCounter(10 * MINUTE_MS, clock)
    counter.add('a')
    clock.advance(6 * MINUTE_MS)
    counter.add('a')
    counter.add('b')
    expect(counter.count('a')).toBe(2)
    clock.advance(5 * MINUTE_MS)
    expect(counter.count('a')).toBe(1)
    expect(counter.count('b')).toBe(1)
    counter.reset('a')
    expect(counter.count('a')).toBe(0)
  })

  it('drops expired keys once it tracks more than its limit', () => {
    const clock = new FakeClock()
    const counter = new SlidingWindowCounter(MINUTE_MS, clock, 2)
    for (const key of ['a', 'b', 'c']) counter.add(key)
    clock.advance(2 * MINUTE_MS)
    counter.add('d')
    expect(counter.count('d')).toBe(1)
    expect(['a', 'b', 'c'].map((key) => counter.count(key))).toEqual([0, 0, 0])
  })
})
