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

import type { AccentId } from './colors.types';

export const darkColors = {
  canvas: '#101214',
  paper: '#191c20',
  raised: '#262b33',
  outline: '#4d5561',
  ink: '#eceef1',
  inkMuted: '#a7adb6',
  inkFaint: '#6b727c',
  hairline: '#363c45',
  mist: '#22262c',
  steel: '#4b525c',
  green: '#5fbf8a',
  amber: '#e0a94a',
  red: '#ef7d70',
  blue: '#6ea8e6',
  apricot: '#e3a46a',
  onAccent: '#0b0f12',
};

export const ACCENTS = {
  teal: { label: 'Teal', main: '#1f6b62', light: '#4e9a90', dark: '#154f49', bright: '#62bdb1' },
  ocean: { label: 'Ocean', main: '#1d5f96', light: '#4c8cc1', dark: '#14466f', bright: '#6fb0e6' },
  indigo: { label: 'Indigo', main: '#3f4fa8', light: '#6c7bcb', dark: '#2d3a80', bright: '#93a0ee' },
  violet: { label: 'Violet', main: '#6a3fa0', light: '#946bc5', dark: '#4e2d78', bright: '#b995ea' },
  plum: { label: 'Plum', main: '#8a3577', light: '#b3619f', dark: '#662558', bright: '#dd8bc9' },
  rose: { label: 'Rose', main: '#a8344f', light: '#cc6079', dark: '#7d2439', bright: '#f08ba1' },
  brick: { label: 'Brick', main: '#a2452a', light: '#c97355', dark: '#78311c', bright: '#ee9778' },
  amber: { label: 'Amber', main: '#8a5a0c', light: '#b98530', dark: '#664106', bright: '#e3b057' },
  forest: { label: 'Forest', main: '#2f6b35', light: '#5a9860', dark: '#214e26', bright: '#7cc783' },
  graphite: { label: 'Graphite', main: '#3d4651', light: '#68727f', dark: '#2a313a', bright: '#aab4c0' },
} as const;

export const ACCENT_IDS = Object.keys(ACCENTS).filter((id): id is AccentId => id in ACCENTS);

export const DEFAULT_ACCENT: AccentId = 'teal';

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
  menuDark: `0 12px 32px ${tint(colors.black, 0.6)}`,
  dialogDark: `0 24px 64px ${tint(colors.black, 0.7)}`,
};

export const colorVariables = {
  '--color-night': colors.night,
  '--color-white-channel': channels(colors.white),
  '--color-black-channel': channels(colors.black),
  '--color-slate-channel': channels(colors.slate),
  '--color-dusk-channel': channels(colors.dusk),
  '--color-mist': colors.mist,
  '--color-steel': colors.steel,
  '--color-segment-hover': tint(colors.white, 0.55),
  '--color-overlay': colors.white,
  '--color-overlay-border': 'transparent',
  '--shadow-menu': shadows.menu,
  '--shadow-dialog': shadows.dialog,
  '--scrim': tint(colors.black, 0.45),
};

export const darkColorVariables = {
  '--color-mist': darkColors.mist,
  '--color-steel': darkColors.steel,
  '--color-segment-hover': tint(colors.white, 0.06),
  '--color-slate-channel': channels(colors.black),
  '--color-dusk-channel': channels(colors.black),
  '--color-overlay': darkColors.raised,
  '--color-overlay-border': darkColors.outline,
  '--shadow-menu': shadows.menuDark,
  '--shadow-dialog': shadows.dialogDark,
  '--scrim': tint(colors.black, 0.7),
};
