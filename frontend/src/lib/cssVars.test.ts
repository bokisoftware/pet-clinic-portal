import { describe, expect, it } from 'vitest';
import { cssVars } from './cssVars';

describe('cssVars', () => {
  it('sets every custom property on the element it is attached to', () => {
    const element = document.createElement('div');
    cssVars({ '--top': '12px', '--lane': '2' })(element);
    expect(element.style.getPropertyValue('--top')).toBe('12px');
    expect(element.style.getPropertyValue('--lane')).toBe('2');
  });

  it('ignores a detached ref', () => {
    expect(() => cssVars({ '--top': '1px' })(null)).not.toThrow();
  });
});
