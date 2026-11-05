import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSheet } from './useSheet';

describe('useSheet', () => {
  it('gives every opening a new key and keeps it while closing', () => {
    const { result } = renderHook(() => useSheet());
    expect(result.current).toMatchObject({ open: false, key: 0 });
    act(() => result.current.show());
    expect(result.current).toMatchObject({ open: true, key: 1 });
    act(() => result.current.hide());
    expect(result.current).toMatchObject({ open: false, key: 1 });
    act(() => result.current.show());
    expect(result.current).toMatchObject({ open: true, key: 2 });
  });
});
