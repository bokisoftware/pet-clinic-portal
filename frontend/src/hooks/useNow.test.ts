import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNow } from './useNow';

describe('useNow', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('starts at the current time and moves on every minute', () => {
    const { result } = renderHook(() => useNow());
    expect(result.current).toBe(Date.parse('2026-03-01T10:00:00Z'));
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe(Date.parse('2026-03-01T10:01:00Z'));
  });
});
