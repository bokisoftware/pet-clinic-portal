import { readFileSync } from 'node:fs';

const cache = new Map<string, string>();

export function loadPrompt(file: URL): string {
  let text = cache.get(file.href);
  if (text === undefined) {
    text = readFileSync(file, 'utf8');
    cache.set(file.href, text);
  }
  return text;
}

export function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
}
