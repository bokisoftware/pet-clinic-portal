import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useObjectUrl } from './useObjectUrl';

describe('useObjectUrl', () => {
  afterEach(() => vi.restoreAllMocks());

  it('makes one URL per blob and frees it shortly after the last user is gone', () => {
    vi.useFakeTimers();
    let next = 0;
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${String(++next)}`);
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const first = new Blob(['a']);
    const { result, rerender, unmount } = renderHook(({ blob }) => useObjectUrl(blob), {
      initialProps: { blob: first as Blob | undefined },
    });
    expect(result.current).toBe('blob:1');
    rerender({ blob: first });
    expect(create).toHaveBeenCalledTimes(1);
    rerender({ blob: new Blob(['b']) });
    expect(result.current).toBe('blob:2');
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:1');
    unmount();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:2');
    vi.useRealTimers();
  });

  it('keeps the URL alive when another component picks the same blob up right away', () => {
    vi.useFakeTimers();
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:shared');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const blob = new Blob(['a']);
    const list = renderHook(() => useObjectUrl(blob));
    list.unmount();
    const detail = renderHook(() => useObjectUrl(blob));
    vi.runAllTimers();
    expect(detail.result.current).toBe('blob:shared');
    expect(revoke).not.toHaveBeenCalled();
    detail.unmount();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:shared');
    vi.useRealTimers();
  });

  it('has no URL without a blob', () => {
    expect(renderHook(() => useObjectUrl(undefined)).result.current).toBeUndefined();
  });
});
