import { describe, expect, it } from 'vitest';
import { channels, colors, darkColors, tint } from './colors';

describe('colours', () => {
  it('turns a named colour into channels and a translucent tint', () => {
    expect(channels(colors.teal)).toBe('31 107 98');
    expect(tint(colors.teal, 0.16)).toBe('rgba(31, 107, 98, 0.16)');
  });
});

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = channels(hex)
    .split(' ')
    .map((value) => Number(value) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe('dark surfaces', () => {
  it('get lighter with each layer, and overlays carry a visible edge', () => {
    expect(luminance(darkColors.paper)).toBeGreaterThan(luminance(darkColors.canvas));
    expect(luminance(darkColors.raised)).toBeGreaterThan(luminance(darkColors.paper));
    expect(contrast(darkColors.raised, darkColors.canvas)).toBeGreaterThan(1.25);
    expect(contrast(darkColors.outline, darkColors.canvas)).toBeGreaterThan(2.2);
    expect(contrast(darkColors.hairline, darkColors.paper)).toBeGreaterThan(1.4);
  });

  it('keeps status tags readable on their own tint in light mode', () => {
    const mixed = (hex: string, share: number) =>
      `#${channels(hex)
        .split(' ')
        .map((value) => Math.round(Number(value) * share + 255 * (1 - share)))
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('')}`;
    expect(contrast(colors.tagGreen, mixed(colors.green, 0.14))).toBeGreaterThan(4.5);
    expect(contrast(colors.tagAmber, mixed(colors.amber, 0.16))).toBeGreaterThan(4.5);
    expect(contrast(colors.tagRed, mixed(colors.red, 0.12))).toBeGreaterThan(4.5);
    expect(contrast(colors.inkMuted, colors.mist)).toBeGreaterThan(4.5);
  });

  it('keeps text readable on every layer', () => {
    for (const surface of [darkColors.canvas, darkColors.paper, darkColors.raised]) {
      expect(contrast(darkColors.ink, surface)).toBeGreaterThan(7);
      expect(contrast(darkColors.inkMuted, surface)).toBeGreaterThan(4.5);
    }
  });
});
