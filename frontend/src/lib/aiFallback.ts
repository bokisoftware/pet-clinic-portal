export const AI_FALLBACK_HEADER = 'x-ai-fallback';

let used = false;
const listeners = new Set<() => void>();

export function aiFallbackUsed(): boolean {
  return used;
}

export function subscribeAiFallback(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markAiFallback(): void {
  if (used) return;
  used = true;
  for (const listener of listeners) listener();
}

export function resetAiFallback(): void {
  used = false;
  for (const listener of listeners) listener();
}
