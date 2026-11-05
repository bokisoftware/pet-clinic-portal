import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSheet, useSheetFor } from './useSheet';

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

describe('useSheetFor', () => {
  it('opens with a value and a new key each time, and keeps the value while closing', () => {
    const { result } = renderHook(() => useSheetFor<string>());
    expect(result.current).toMatchObject({ open: false, value: null, key: 0 });
    act(() => result.current.show('a'));
    expect(result.current).toMatchObject({ open: true, value: 'a', key: 1 });
    act(() => result.current.hide());
    expect(result.current).toMatchObject({ open: false, value: 'a', key: 1 });
  });
});
