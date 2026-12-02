export type CssVars = Record<`--${string}`, string>;

export type RefCallback = (element: HTMLElement | null) => void;

const MAX_CACHED = 5000;
const cache = new Map<string, RefCallback>();

export function cssVars(vars: CssVars): RefCallback {
  const key = JSON.stringify(vars);
  const cached = cache.get(key);
  if (cached) return cached;
  const callback: RefCallback = (element) => {
    if (!element) return;
    for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, value);
  };
  if (cache.size >= MAX_CACHED) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, callback);
  return callback;
}
