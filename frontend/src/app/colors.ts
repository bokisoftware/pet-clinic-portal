export const colors = {
  teal: '#1f6b62',
  tealLight: '#4e9a90',
  tealDark: '#154f49',
  apricot: '#c7742a',
  apricotLight: '#e3a46a',
  apricotDark: '#9a5617',
  green: '#2f8f5b',
  amber: '#c98a1a',
  red: '#c0392b',
  blue: '#2f6fb0',
  ink: '#17171a',
  inkMuted: '#55534e',
  inkFaint: '#a8a49c',
  warmInk: '#1c1b19',
  canvas: '#f4f5f7',
  white: '#ffffff',
  black: '#000000',
  hairline: '#e1e2e6',
  mist: '#e9ebee',
  steel: '#c9cdd3',
  slate: '#101828',
  dusk: '#0f172a',
  night: '#111111',
};

export function channels(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].join(' ');
}

export function tint(hex: string, opacity: number): string {
  return `rgba(${channels(hex).split(' ').join(', ')}, ${String(opacity)})`;
}

export const shadows = {
  segment: `0 1px 2px ${tint(colors.slate, 0.12)}, 0 0 0 1px ${tint(colors.slate, 0.04)}`,
  thumb: `0 1px 3px ${tint(colors.slate, 0.3)}`,
  menu: `0 8px 24px ${tint(colors.black, 0.12)}`,
  dialog: `0 16px 48px ${tint(colors.black, 0.18)}`,
};

export const colorVariables = {
  '--color-night': colors.night,
  '--color-white-channel': channels(colors.white),
  '--color-black-channel': channels(colors.black),
  '--color-slate-channel': channels(colors.slate),
  '--color-dusk-channel': channels(colors.dusk),
};
