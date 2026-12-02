import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSheet, useSheetFor } from './useSheet';

describe('useSheet', () => {
  it('gives every opening a new key and keeps it while closing', () => {
    const { result } = renderHook(() => useSheet());
    const closed = result.current.key;
    expect(result.current.open).toBe(false);
    act(() => result.current.show());
    const first = result.current.key;
    expect(result.current.open).toBe(true);
    expect(first).not.toBe(closed);
    act(() => result.current.hide());
    expect(result.current).toMatchObject({ open: false, key: first });
    act(() => result.current.show());
    expect(result.current.key).not.toBe(first);
  });

  it('gives two sheets on one page different keys', () => {
    const { result } = renderHook(() => [useSheet(), useSheet()]);
    const [adding, editing] = result.current;
    expect(adding?.key).not.toBe(editing?.key);
  });
});

describe('useSheetFor', () => {
  it('opens with a value and a new key each time, and keeps the value while closing', () => {
    const { result } = renderHook(() => useSheetFor<string>());
    const closed = result.current.key;
    expect(result.current).toMatchObject({ open: false, value: null });
    act(() => result.current.show('a'));
    const first = result.current.key;
    expect(result.current).toMatchObject({ open: true, value: 'a' });
    expect(first).not.toBe(closed);
    act(() => result.current.hide());
    expect(result.current).toMatchObject({ open: false, value: 'a', key: first });
  });
});
