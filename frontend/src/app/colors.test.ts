import { describe, expect, it } from 'vitest';
import { channels, colors, tint } from './colors';

describe('colours', () => {
  it('turns a named colour into channels and a translucent tint', () => {
    expect(channels(colors.teal)).toBe('31 107 98');
    expect(tint(colors.teal, 0.16)).toBe('rgba(31, 107, 98, 0.16)');
  });
});
