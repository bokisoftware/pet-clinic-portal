import type { GuideRun } from './guide.types';

const STORAGE_KEY = 'pp-guide';
const listeners = new Set<() => void>();
let run: GuideRun | null = read();

function read(): GuideRun | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (!('id' in parsed) || !('index' in parsed)) return null;
    const { id, index } = parsed;
    if (typeof id !== 'string' || typeof index !== 'number') return null;
    return { id, index, started: 0 };
  } catch {
    return null;
  }
}

function write(next: GuideRun | null): void {
  run = next;
  try {
    if (next) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    run = next;
  }
  for (const listener of listeners) listener();
}

export function guideRun(): GuideRun | null {
  return run;
}

export function subscribeGuide(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startTutorial(id: string, index = 0): void {
  write({ id, index, started: (run?.started ?? 0) + 1 });
}

export function moveTutorial(index: number): void {
  if (run && run.index !== index) write({ ...run, index });
}

export function stopTutorial(): void {
  if (run) write(null);
}
