export const colors = {
  teal: '#1f6b62',
  tealLight: '#4e9a90',
  tealDark: '#154f49',
  apricot: '#b4631c',
  apricotLight: '#d99a5b',
  apricotDark: '#8a4a12',
  green: '#1b7f4b',
  amber: '#9a6700',
  red: '#c5352b',
  blue: '#1d63c7',
  ink: '#16202b',
  inkMuted: '#56626f',
  inkFaint: '#8a94a0',
  warmInk: '#16202b',
  canvas: '#ffffff',
  sunken: '#f4f5f7',
  white: '#ffffff',
  black: '#000000',
  hairline: '#dde1e6',
  outline: '#8c96a3',
  mist: '#eef0f3',
  steel: '#c3c9d1',
  tagGreen: '#11603a',
  tagAmber: '#7a5200',
  tagRed: '#a12a22',
  sidebar: '#131a22',
  sidebarText: '#b8c2cc',
  sidebarActive: '#27313d',
  slate: '#101828',
  dusk: '#0f172a',
  night: '#111111',
};

import type { AccentId } from './colors.types';

export const darkColors = {
  canvas: '#0e1116',
  paper: '#151a21',
  raised: '#232b35',
  sunken: '#12161c',
  outline: '#55606d',
  ink: '#e6e9ed',
  inkMuted: '#a3adb8',
  inkFaint: '#6c7682',
  hairline: '#303945',
  mist: '#1d232b',
  steel: '#4b5563',
  sidebar: '#0a0d11',
  sidebarText: '#a3adb8',
  sidebarActive: '#1f262f',
  green: '#56b985',
  amber: '#d9a441',
  red: '#ee7b6e',
  blue: '#74a9ee',
  apricot: '#e3a46a',
  onAccent: '#0b0f12',
};

export const ACCENTS = {
  cobalt: { label: 'Cobalt', main: '#1857d6', light: '#4f82e6', dark: '#0f43ad', bright: '#7ea8ff' },
  teal: { label: 'Teal', main: '#1f6b62', light: '#4e9a90', dark: '#154f49', bright: '#62bdb1' },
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

export const DEFAULT_ACCENT: AccentId = 'cobalt';

export function channels(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].join(' ');
}

export function tint(hex: string, opacity: number): string {
  return `rgba(${channels(hex).split(' ').join(', ')}, ${String(opacity)})`;
}

export const shadows = {
  segment: 'none',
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
  '--color-sunken': colors.sunken,
  '--tag-success': colors.tagGreen,
  '--tag-warning': colors.tagAmber,
  '--tag-error': colors.tagRed,
  '--color-outline': colors.outline,
  '--color-sidebar': colors.sidebar,
  '--color-sidebar-text': colors.sidebarText,
  '--color-sidebar-active': colors.sidebarActive,
  '--font-mono': "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace",
  '--color-overlay-border': colors.hairline,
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
  '--color-sunken': darkColors.sunken,
  '--tag-success': darkColors.green,
  '--tag-warning': darkColors.amber,
  '--tag-error': darkColors.red,
  '--color-outline': darkColors.outline,
  '--color-sidebar': darkColors.sidebar,
  '--color-sidebar-text': darkColors.sidebarText,
  '--color-sidebar-active': darkColors.sidebarActive,
  '--color-overlay-border': darkColors.outline,
  '--shadow-menu': shadows.menuDark,
  '--shadow-dialog': shadows.dialogDark,
  '--scrim': tint(colors.black, 0.7),
};
