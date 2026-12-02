import { useEffect, useMemo } from 'react';

type Held = { url: string; users: number; release: ReturnType<typeof setTimeout> | undefined };

const RELEASE_AFTER_MS = 1000;
const held = new Map<Blob, Held>();

function urlOf(blob: Blob): Held {
  let entry = held.get(blob);
  if (!entry) {
    entry = { url: URL.createObjectURL(blob), users: 0, release: undefined };
    held.set(blob, entry);
  }
  return entry;
}

function hold(blob: Blob): void {
  const entry = urlOf(blob);
  entry.users += 1;
  clearTimeout(entry.release);
}

function letGo(blob: Blob): void {
  const entry = held.get(blob);
  if (!entry) return;
  entry.users -= 1;
  if (entry.users > 0) return;
  entry.release = setTimeout(() => {
    URL.revokeObjectURL(entry.url);
    held.delete(blob);
  }, RELEASE_AFTER_MS);
}

export function useObjectUrl(blob: Blob | undefined): string | undefined {
  const url = useMemo(() => (blob ? urlOf(blob).url : undefined), [blob]);
  useEffect(() => {
    if (!blob) return;
    hold(blob);
    return () => letGo(blob);
  }, [blob]);
  return url;
}
