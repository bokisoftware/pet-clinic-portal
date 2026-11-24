import { describe, expect, it } from 'vitest';
import { keepUnitsTogether } from './keepTogether';

describe('keepUnitsTogether', () => {
  it('joins a number to its unit with a non-breaking space', () => {
    expect(keepUnitsTogether('Invoiced in the last 30 days')).toBe('Invoiced in the last 30 days');
    expect(keepUnitsTogether('1,292 visits over 12 months')).toBe('1,292 visits over 12 months');
  });

  it('leaves other text alone', () => {
    expect(keepUnitsTogether('Monday mornings busiest')).toBe('Monday mornings busiest');
  });
});
