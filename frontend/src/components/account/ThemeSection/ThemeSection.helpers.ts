import type { Mode } from './ThemeSection.types';

export function isMode(value: unknown): value is Mode {
  return value === 'light' || value === 'dark' || value === 'system';
}
