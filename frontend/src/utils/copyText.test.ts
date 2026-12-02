import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './copyText';

describe('copyText', () => {
  afterEach(() => vi.restoreAllMocks());

  it('copies through a selection on plain http, where the clipboard API is missing', async () => {
    const copied: string[] = [];
    document.execCommand = vi.fn(() => {
      copied.push(document.querySelector('textarea')?.value ?? '');
      return true;
    });
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    expect(await copyText('985112010000001')).toBe(true);
    expect(copied).toEqual(['985112010000001']);
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('reports a failure when the browser refuses', async () => {
    document.execCommand = vi.fn(() => false);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    expect(await copyText('x')).toBe(false);
  });
});
