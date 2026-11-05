import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useObjectUrl } from './useObjectUrl';

describe('useObjectUrl', () => {
  afterEach(() => vi.restoreAllMocks());

  it('makes one URL per blob and frees it when the blob changes or the owner unmounts', () => {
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
    expect(revoke).toHaveBeenCalledWith('blob:1');
    unmount();
    expect(revoke).toHaveBeenCalledWith('blob:2');
  });

  it('has no URL without a blob', () => {
    expect(renderHook(() => useObjectUrl(undefined)).result.current).toBeUndefined();
  });
});
