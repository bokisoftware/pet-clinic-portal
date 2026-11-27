import { ACCENT_IDS, DEFAULT_ACCENT } from './colors';
import type { AccentId } from './colors.types';

const STORAGE_KEY = 'pp-accent';
const MODE_KEY = 'mui-mode';

export function settleMode(): void {
  try {
    if (window.localStorage.getItem(MODE_KEY) === 'system') window.localStorage.setItem(MODE_KEY, 'light');
  } catch {
    return;
  }
}

settleMode();
const listeners = new Set<() => void>();
let accent: AccentId = read();

function isAccent(value: string | null): value is AccentId {
  return ACCENT_IDS.some((id) => id === value);
}

function read(): AccentId {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isAccent(stored) ? stored : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

export function currentAccent(): AccentId {
  return accent;
}

export function subscribeAccent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function chooseAccent(next: AccentId): void {
  if (next === accent) return;
  accent = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    accent = next;
  }
  for (const listener of listeners) listener();
}
